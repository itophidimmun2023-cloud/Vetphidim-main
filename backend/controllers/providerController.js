import {
  deleteFirebaseAuthUser,
  updateFirebaseAuthUser,
} from '../config/firebase.js';
import { isDbConnected } from '../config/db.js';
import {
  parsePagination,
  parseWardNumber,
  sanitizeString,
  validateCoordinates,
} from '../middleware/validationMiddleware.js';
import Provider from '../models/Provider.js';
import User from '../models/User.js';
import { recordAuditLog } from '../services/auditService.js';
import { notifyRole } from '../services/notificationService.js';
import { hashPassword } from '../services/passwordService.js';
import { emitPublicProviderEvent } from '../sockets/socketHandler.js';
import { escapeRegex, haversineKm } from '../utils/codeGenerator.js';

const sanitizePublicProvider = (p) => ({
  _id: p._id,
  fullName: p.fullName,
  mobileNumber: p.mobileNumber,
  wardNumber: p.wardNumber,
  assignedWards: p.assignedWards || [],
  serviceAreaName: p.serviceAreaName || '',
  specialization: p.specialization || '',
  availability: p.availability,
  latitude: p.latitude,
  longitude: p.longitude,
  locationUpdatedAt: p.locationUpdatedAt,
  isActive: p.isActive,
  distanceKm: p.distanceKm ?? undefined,
});

export const getPublicProviders = async (req, res) => {
  try {
    if (!isDbConnected()) {
      return res.json({ data: [], dbConnected: false });
    }

    const coords = validateCoordinates(req.query.lat, req.query.lng);
    const filter = { isActive: true };

    if (req.query.wardNumber && !Number.isNaN(Number(req.query.wardNumber))) {
      const w = Number(req.query.wardNumber);
      filter.$or = [{ wardNumber: w }, { assignedWards: w }];
    }
    if (req.query.availability && ['Available', 'Busy', 'Unavailable'].includes(req.query.availability)) {
      filter.availability = req.query.availability;
    }

    let providers = [];
    if (coords) {
      providers = await Provider.aggregate([
        {
          $geoNear: {
            near: { type: 'Point', coordinates: [coords.lng, coords.lat] },
            distanceField: 'distanceMeters',
            spherical: true,
            query: filter,
          },
        },
        {
          $addFields: {
            distanceKm: { $round: [{ $divide: ['$distanceMeters', 1000] }, 2] },
          },
        },
      ]);
    } else {
      const raw = await Provider.find(filter).sort({ availability: 1, fullName: 1 }).lean();
      providers = raw.map((p) => ({
        ...p,
        distanceKm: haversineKm(27.1436, 87.7676, p.latitude, p.longitude),
      }));
    }

    res.json({
      data: providers.map(sanitizePublicProvider),
      dbConnected: true,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load public AI service providers.' });
  }
};

export const getProviders = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};

    if (req.user.role === 'farmer') {
      filter.isActive = true;
    } else if (req.query.isActive === 'true' || req.query.isActive === 'false') {
      filter.isActive = req.query.isActive === 'true';
    }

    if (req.query.wardNumber && !Number.isNaN(Number(req.query.wardNumber))) {
      const w = Number(req.query.wardNumber);
      filter.$or = [{ wardNumber: w }, { assignedWards: w }];
    }
    if (req.query.availability && ['Available', 'Busy', 'Unavailable'].includes(req.query.availability)) {
      filter.availability = req.query.availability;
    }
    if (req.query.search) {
      const rx = new RegExp(escapeRegex(sanitizeString(req.query.search, 80)), 'i');
      filter.$and = filter.$and || [];
      filter.$and.push({
        $or: [{ fullName: rx }, { mobileNumber: rx }, { serviceAreaName: rx }, { email: rx }],
      });
    }

    const [providers, total] = await Promise.all([
      Provider.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Provider.countDocuments(filter),
    ]);

    res.json({
      data: providers,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load AI service providers.' });
  }
};

export const getNearbyProviders = async (req, res) => {
  try {
    const coords = validateCoordinates(req.query.lat, req.query.lng);
    const filter = { isActive: true };

    if (req.query.wardNumber && !Number.isNaN(Number(req.query.wardNumber))) {
      const w = Number(req.query.wardNumber);
      filter.$or = [{ wardNumber: w }, { assignedWards: w }];
    }
    if (req.query.availability && ['Available', 'Busy', 'Unavailable'].includes(req.query.availability)) {
      filter.availability = req.query.availability;
    }

    let providers = [];
    if (coords) {
      // Use MongoDB 2dsphere $geoNear aggregation
      providers = await Provider.aggregate([
        {
          $geoNear: {
            near: { type: 'Point', coordinates: [coords.lng, coords.lat] },
            distanceField: 'distanceMeters',
            spherical: true,
            query: filter,
          },
        },
        {
          $addFields: {
            distanceKm: { $round: [{ $divide: ['$distanceMeters', 1000] }, 2] },
          },
        },
      ]);
    } else {
      const raw = await Provider.find(filter).sort({ availability: 1, fullName: 1 }).lean();
      providers = raw.map((p) => ({
        ...p,
        distanceKm: haversineKm(27.1436, 87.7676, p.latitude, p.longitude),
      }));
    }

    res.json({ data: providers });
  } catch (error) {
    res.status(500).json({ message: 'Failed to find nearby providers.' });
  }
};

export const createProvider = async (req, res) => {
  try {
    const fullName = sanitizeString(req.body.fullName, 120);
    const mobileNumber = sanitizeString(req.body.mobileNumber, 30);
    const email = sanitizeString(req.body.email, 160).toLowerCase();
    const password = String(req.body.password || '');
    const wardNumber = parseWardNumber(req.body.wardNumber);

    if (!fullName || !mobileNumber || !email || !wardNumber) {
      return res.status(400).json({
        message: 'Full name, mobile, email, and ward (1-14) are required.',
      });
    }

    if (password && (password.length < 8 || password.length > 128)) {
      return res.status(400).json({
        message: 'Password must be between 8 and 128 characters when provided.',
      });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const user = await User.create({
      email,
      name: fullName,
      phone: mobileNumber,
      role: 'admin',
      wardNumber,
      passwordHash: password ? await hashPassword(password) : undefined,
      isActive: true,
      createdBy: req.user._id,
      updatedBy: req.user._id,
    });

    const coords =
      validateCoordinates(req.body.latitude, req.body.longitude) || {
        lat: 27.1436,
        lng: 87.7676,
      };
    const assignedWards = Array.isArray(req.body.assignedWards) && req.body.assignedWards.length > 0
      ? req.body.assignedWards.map(Number).filter((w) => w >= 1 && w <= 14)
      : [wardNumber];

    const provider = await Provider.create({
      userId: user._id,
      fullName,
      mobileNumber,
      email,
      licenseNumber: sanitizeString(req.body.licenseNumber, 60),
      specialization: sanitizeString(
        req.body.specialization || 'Livestock Artificial Insemination Technician',
        120
      ),
      wardNumber,
      assignedWards,
      serviceAreaName: sanitizeString(req.body.serviceAreaName || `Ward ${wardNumber}, Phidim`, 120),
      permanentAddress: sanitizeString(req.body.permanentAddress, 250),
      availability: ['Available', 'Busy', 'Unavailable'].includes(req.body.availability)
        ? req.body.availability
        : 'Available',
      latitude: coords.lat,
      longitude: coords.lng,
      location: { type: 'Point', coordinates: [coords.lng, coords.lat] },
      locationUpdatedAt: new Date(),
      isActive: true,
      createdBy: req.user._id,
      updatedBy: req.user._id,
    });

    await recordAuditLog({
      req,
      action: 'PROVIDER_CREATED',
      resourceType: 'Provider',
      resourceId: provider._id,
      details: `Created AI Service Provider ${fullName} (Ward ${wardNumber})`,
    });

    await notifyRole({
      role: 'superadmin',
      title: 'New AI Service Provider Added',
      message: `${fullName} has been authorized as an AI technician for Ward ${wardNumber}.`,
      type: 'account',
      relatedId: provider._id,
    });

    emitPublicProviderEvent('provider:created', sanitizePublicProvider(provider));

    res.status(201).json({ provider });
  } catch (error) {
    const status = error.statusCode || 500;
    res.status(status).json({ message: error.message || 'Failed to create provider.' });
  }
};

export const updateProvider = async (req, res) => {
  try {
    const provider = await Provider.findById(req.params.id);
    if (!provider) return res.status(404).json({ message: 'Provider not found.' });

    if (
      req.user.role === 'admin' &&
      (!req.providerProfile || req.providerProfile._id.toString() !== provider._id.toString())
    ) {
      return res.status(403).json({ message: 'You can only update your own provider profile.' });
    }

    if (req.body.fullName) provider.fullName = sanitizeString(req.body.fullName, 120);
    if (req.body.mobileNumber) provider.mobileNumber = sanitizeString(req.body.mobileNumber, 30);
    if (req.body.licenseNumber !== undefined) provider.licenseNumber = sanitizeString(req.body.licenseNumber, 60);
    if (req.body.specialization !== undefined) provider.specialization = sanitizeString(req.body.specialization, 120);
    if (req.body.serviceAreaName !== undefined) provider.serviceAreaName = sanitizeString(req.body.serviceAreaName, 120);
    if (req.body.permanentAddress !== undefined) provider.permanentAddress = sanitizeString(req.body.permanentAddress, 250);
    if (req.body.wardNumber) {
      const w = parseWardNumber(req.body.wardNumber);
      if (!w) return res.status(400).json({ message: 'Invalid ward number.' });
      provider.wardNumber = w;
    }
    if (Array.isArray(req.body.assignedWards)) {
      provider.assignedWards = req.body.assignedWards.map(Number).filter((w) => w >= 1 && w <= 14);
    }
    if (req.body.availability && ['Available', 'Busy', 'Unavailable'].includes(req.body.availability)) {
      provider.availability = req.body.availability;
    }
    if (req.body.latitude !== undefined && req.body.longitude !== undefined) {
      const coords = validateCoordinates(req.body.latitude, req.body.longitude);
      if (coords) {
        provider.latitude = coords.lat;
        provider.longitude = coords.lng;
        provider.location = { type: 'Point', coordinates: [coords.lng, coords.lat] };
        provider.locationUpdatedAt = new Date();
      }
    }

    if (req.user.role === 'superadmin' && typeof req.body.isActive === 'boolean') {
      provider.isActive = req.body.isActive;
      await User.findByIdAndUpdate(provider.userId, { isActive: req.body.isActive });
      await updateFirebaseAuthUser(
        (await User.findById(provider.userId))?.firebaseUid,
        { disabled: !req.body.isActive }
      ).catch(() => {});
    }

    provider.updatedBy = req.user._id;
    await provider.save();

    await User.findByIdAndUpdate(provider.userId, {
      name: provider.fullName,
      phone: provider.mobileNumber,
      wardNumber: provider.wardNumber,
      updatedBy: req.user._id,
    });

    await recordAuditLog({
      req,
      action: 'PROVIDER_UPDATED',
      resourceType: 'Provider',
      resourceId: provider._id,
      details: `Updated provider ${provider.fullName}`,
    });

    emitPublicProviderEvent('provider:updated', sanitizePublicProvider(provider));

    res.json({ provider });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update provider.' });
  }
};

export const updateMyProviderLocation = async (req, res) => {
  try {
    const provider = req.providerProfile;
    if (!provider) {
      return res.status(404).json({ message: 'Provider profile not found.' });
    }

    const coords = validateCoordinates(req.body.latitude, req.body.longitude);
    if (!coords) {
      return res.status(400).json({ message: 'Valid latitude and longitude coordinates are required.' });
    }

    provider.latitude = coords.lat;
    provider.longitude = coords.lng;
    provider.location = { type: 'Point', coordinates: [coords.lng, coords.lat] };
    provider.locationUpdatedAt = new Date();

    if (req.body.serviceAreaName) {
      provider.serviceAreaName = sanitizeString(req.body.serviceAreaName, 120);
    }
    if (req.body.availability && ['Available', 'Busy', 'Unavailable'].includes(req.body.availability)) {
      provider.availability = req.body.availability;
    }

    provider.updatedBy = req.user._id;
    await provider.save();

    await recordAuditLog({
      req,
      action: 'PROVIDER_LOCATION_UPDATED',
      resourceType: 'Provider',
      resourceId: provider._id,
      details: `Updated service location to (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)})`,
    });

    emitPublicProviderEvent('provider:updated', sanitizePublicProvider(provider));

    res.json({ provider });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update service location.' });
  }
};

export const deleteProvider = async (req, res) => {
  try {
    const provider = await Provider.findById(req.params.id);
    if (!provider) return res.status(404).json({ message: 'Provider not found.' });

    const user = await User.findById(provider.userId);
    if (user) {
      await deleteFirebaseAuthUser(user.firebaseUid).catch(() => {});
      await User.deleteOne({ _id: user._id });
    }
    await Provider.deleteOne({ _id: provider._id });

    await recordAuditLog({
      req,
      action: 'PROVIDER_DELETED',
      resourceType: 'Provider',
      resourceId: provider._id,
      details: `Deleted provider ${provider.fullName}`,
    });

    emitPublicProviderEvent('provider:deleted', { _id: provider._id });

    res.json({ message: 'Provider deleted successfully.' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete provider.' });
  }
};
