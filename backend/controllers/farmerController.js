import { deleteFirebaseAuthUser } from '../config/firebase.js';
import {
  parsePagination,
  parseWardNumber,
  sanitizeString,
  validateCoordinates,
} from '../middleware/validationMiddleware.js';
import Animal from '../models/Animal.js';
import Farmer from '../models/Farmer.js';
import User from '../models/User.js';
import { recordAuditLog } from '../services/auditService.js';
import { escapeRegex } from '../utils/codeGenerator.js';
import { hashPassword } from '../services/passwordService.js';

export const getFarmers = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};

    if (req.user.role === 'farmer') {
      if (!req.farmerProfile) return res.json({ data: [], pagination: { page: 1, limit, total: 0, totalPages: 0 } });
      filter._id = req.farmerProfile._id;
    }

    if (req.query.wardNumber && !Number.isNaN(Number(req.query.wardNumber))) {
      filter.wardNumber = Number(req.query.wardNumber);
    }
    if (req.query.search) {
      const rx = new RegExp(escapeRegex(sanitizeString(req.query.search, 80)), 'i');
      filter.$or = [{ fullName: rx }, { mobileNumber: rx }, { email: rx }, { villageTole: rx }];
    }

    const [farmers, total] = await Promise.all([
      Farmer.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Farmer.countDocuments(filter),
    ]);

    res.json({
      data: farmers,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch farmers.' });
  }
};

export const getFarmerById = async (req, res) => {
  try {
    const farmer = await Farmer.findById(req.params.id).lean();
    if (!farmer) return res.status(404).json({ message: 'Farmer not found.' });

    if (
      req.user.role === 'farmer' &&
      (!req.farmerProfile || req.farmerProfile._id.toString() !== farmer._id.toString())
    ) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    const animals = await Animal.find({ farmerId: farmer._id, isActive: true }).sort({ createdAt: -1 }).lean();
    res.json({ farmer, animals });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch farmer details.' });
  }
};

export const createFarmer = async (req, res) => {
  try {
    const fullName = sanitizeString(req.body.fullName, 120);
    const mobileNumber = sanitizeString(req.body.mobileNumber, 30);
    const email = sanitizeString(req.body.email, 160).toLowerCase();
    const password = String(req.body.password || '');
    const wardNumber = parseWardNumber(req.body.wardNumber);

    if (!fullName || !mobileNumber || !email || !wardNumber) {
      return res.status(400).json({
        message: 'Full name, mobile number, email, and ward number (1-14) are required.',
      });
    }
    if (password && (password.length < 8 || password.length > 128)) {
      return res.status(400).json({
        message: 'Password must be between 8 and 128 characters when provided.',
      });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ message: 'A user with this email already exists.' });
    }

    const user = await User.create({
      email,
      name: fullName,
      phone: mobileNumber,
      role: 'farmer',
      wardNumber,
      passwordHash: password ? await hashPassword(password) : undefined,
      isActive: true,
      createdBy: req.user._id,
      updatedBy: req.user._id,
    });

    const coords = validateCoordinates(req.body.latitude, req.body.longitude);
    const farmerPayload = {
      userId: user._id,
      fullName,
      mobileNumber,
      email,
      province: sanitizeString(req.body.province || 'Koshi', 60),
      district: sanitizeString(req.body.district || 'Panchthar', 60),
      municipality: sanitizeString(req.body.municipality || 'Phidim Municipality', 80),
      wardNumber,
      villageTole: sanitizeString(req.body.villageTole, 120),
      address: sanitizeString(req.body.address, 250),
      createdBy: req.user._id,
      updatedBy: req.user._id,
    };

    if (coords) {
      farmerPayload.latitude = coords.lat;
      farmerPayload.longitude = coords.lng;
      farmerPayload.location = { type: 'Point', coordinates: [coords.lng, coords.lat] };
    }

    const farmer = await Farmer.create(farmerPayload);

    await recordAuditLog({
      req,
      action: 'FARMER_CREATED',
      resourceType: 'Farmer',
      resourceId: farmer._id,
      details: `Created farmer ${fullName} (Ward ${wardNumber})`,
    });

    res.status(201).json({ farmer });
  } catch (error) {
    const status = error.statusCode || 500;
    res.status(status).json({ message: error.message || 'Failed to create farmer.' });
  }
};

export const updateFarmer = async (req, res) => {
  try {
    const farmer = await Farmer.findById(req.params.id);
    if (!farmer) return res.status(404).json({ message: 'Farmer not found.' });

    if (
      req.user.role === 'farmer' &&
      (!req.farmerProfile || req.farmerProfile._id.toString() !== farmer._id.toString())
    ) {
      return res.status(403).json({ message: 'You can only update your own profile.' });
    }

    if (req.body.fullName) farmer.fullName = sanitizeString(req.body.fullName, 120);
    if (req.body.mobileNumber) farmer.mobileNumber = sanitizeString(req.body.mobileNumber, 30);
    if (req.body.wardNumber) {
      const w = parseWardNumber(req.body.wardNumber);
      if (!w) return res.status(400).json({ message: 'Ward number must be between 1 and 14.' });
      farmer.wardNumber = w;
    }
    if (req.body.villageTole !== undefined) farmer.villageTole = sanitizeString(req.body.villageTole, 120);
    if (req.body.address !== undefined) farmer.address = sanitizeString(req.body.address, 250);
    if (req.body.province) farmer.province = sanitizeString(req.body.province, 60);
    if (req.body.district) farmer.district = sanitizeString(req.body.district, 60);
    if (req.body.municipality) farmer.municipality = sanitizeString(req.body.municipality, 80);

    if (req.body.latitude !== undefined && req.body.longitude !== undefined) {
      const coords = validateCoordinates(req.body.latitude, req.body.longitude);
      if (coords) {
        farmer.latitude = coords.lat;
        farmer.longitude = coords.lng;
        farmer.location = { type: 'Point', coordinates: [coords.lng, coords.lat] };
      }
    }

    if (req.user.role === 'superadmin' && typeof req.body.isActive === 'boolean') {
      farmer.isActive = req.body.isActive;
      await User.findByIdAndUpdate(farmer.userId, { isActive: req.body.isActive });
    }

    farmer.updatedBy = req.user._id;
    await farmer.save();

    await User.findByIdAndUpdate(farmer.userId, {
      name: farmer.fullName,
      phone: farmer.mobileNumber,
      wardNumber: farmer.wardNumber,
      updatedBy: req.user._id,
    });

    await recordAuditLog({
      req,
      action: 'FARMER_UPDATED',
      resourceType: 'Farmer',
      resourceId: farmer._id,
      details: `Updated farmer ${farmer.fullName}`,
    });

    res.json({ farmer });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update farmer.' });
  }
};

export const deleteFarmer = async (req, res) => {
  try {
    const farmer = await Farmer.findById(req.params.id);
    if (!farmer) return res.status(404).json({ message: 'Farmer not found.' });

    const user = await User.findById(farmer.userId);
    if (user) {
      await deleteFirebaseAuthUser(user.firebaseUid).catch(() => {});
      await User.deleteOne({ _id: user._id });
    }
    await Animal.deleteMany({ farmerId: farmer._id });
    await Farmer.deleteOne({ _id: farmer._id });

    await recordAuditLog({
      req,
      action: 'FARMER_DELETED',
      resourceType: 'Farmer',
      resourceId: farmer._id,
      details: `Deleted farmer ${farmer.fullName}`,
    });

    res.json({ message: 'Farmer deleted successfully.' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete farmer.' });
  }
};
