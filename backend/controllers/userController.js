import {
  deleteFirebaseAuthUser,
  updateFirebaseAuthUser,
} from '../config/firebase.js';
import {
  parsePagination,
  parseWardNumber,
  sanitizeString,
  validateCoordinates,
} from '../middleware/validationMiddleware.js';
import Farmer from '../models/Farmer.js';
import Provider from '../models/Provider.js';
import User from '../models/User.js';
import { recordAuditLog } from '../services/auditService.js';
import { notifyRole } from '../services/notificationService.js';
import { hashPassword } from '../services/passwordService.js';
import { escapeRegex } from '../utils/codeGenerator.js';

export const getUsers = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};
    if (req.query.role && ['superadmin', 'admin', 'farmer'].includes(req.query.role)) {
      filter.role = req.query.role;
    }
    if (req.query.isActive === 'true' || req.query.isActive === 'false') {
      filter.isActive = req.query.isActive === 'true';
    }
    if (req.query.search) {
      const rx = new RegExp(escapeRegex(sanitizeString(req.query.search, 80)), 'i');
      filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
    }

    const [users, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      User.countDocuments(filter),
    ]);

    res.json({
      data: users,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load users.' });
  }
};

export const createUserAccount = async (req, res) => {
  try {
    const email = sanitizeString(req.body.email, 160).toLowerCase();
    const password = String(req.body.password || '');
    const name = sanitizeString(req.body.name, 120);
    const phone = sanitizeString(req.body.phone, 30);
    const role = req.body.role;
    const wardNumber = parseWardNumber(req.body.wardNumber);

    if (!email || !name) {
      return res.status(400).json({
        message: 'Name and valid email are required.',
      });
    }

    if (password && (password.length < 8 || password.length > 128)) {
      return res.status(400).json({
        message: 'Password must be between 8 and 128 characters when provided.',
      });
    }

    if (!['admin', 'farmer'].includes(role)) {
      return res.status(400).json({
        message: 'Role must be either "admin" (AI Service Provider) or "farmer".',
      });
    }

    const existingEmail = await User.findOne({ email });
    if (existingEmail) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const user = await User.create({
      email,
      name,
      phone,
      role,
      wardNumber: wardNumber || 1,
      passwordHash: password ? await hashPassword(password) : undefined,
      isActive: true,
      createdBy: req.user._id,
      updatedBy: req.user._id,
    });

    let profile = null;
    if (role === 'admin') {
      const coords =
        validateCoordinates(req.body.latitude, req.body.longitude) || {
          lat: 27.1436,
          lng: 87.7676,
        };
      const assignedWards = Array.isArray(req.body.assignedWards)
        ? req.body.assignedWards.map(Number).filter((w) => w >= 1 && w <= 14)
        : [wardNumber || 1];

      profile = await Provider.create({
        userId: user._id,
        fullName: name,
        mobileNumber: phone || 'N/A',
        email,
        licenseNumber: sanitizeString(req.body.licenseNumber, 60),
        specialization: sanitizeString(
          req.body.specialization || 'Livestock Artificial Insemination Technician',
          120
        ),
        wardNumber: wardNumber || 1,
        assignedWards,
        serviceAreaName: sanitizeString(req.body.serviceAreaName || 'Phidim Municipality', 120),
        availability: 'Available',
        latitude: coords.lat,
        longitude: coords.lng,
        location: { type: 'Point', coordinates: [coords.lng, coords.lat] },
        isActive: true,
        createdBy: req.user._id,
        updatedBy: req.user._id,
      });

      await notifyRole({
        role: 'superadmin',
        title: 'New AI Service Provider Created',
        message: `Authorized technician ${name} (Ward ${wardNumber || 1}) was added.`,
        type: 'account',
        relatedId: profile._id,
      });
    } else if (role === 'farmer') {
      profile = await Farmer.create({
        userId: user._id,
        fullName: name,
        mobileNumber: phone || 'N/A',
        email,
        wardNumber: wardNumber || 1,
        villageTole: sanitizeString(req.body.villageTole, 120),
        address: sanitizeString(req.body.address, 250),
        createdBy: req.user._id,
        updatedBy: req.user._id,
      });
    }

    await recordAuditLog({
      req,
      action: 'USER_CREATED',
      resourceType: 'User',
      resourceId: user._id,
      details: `Created ${role} account for ${name} (${email})`,
    });

    const userResponse = user.toObject();
    delete userResponse.passwordHash;
    res.status(201).json({ user: userResponse, profile });
  } catch (error) {
    const status = error.statusCode || 500;
    res.status(status).json({ message: error.message || 'Failed to create user account.' });
  }
};

export const updateUserAccount = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    if (user.role === 'superadmin' && user._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Cannot modify another Super Admin account.' });
    }

    const name = req.body.name ? sanitizeString(req.body.name, 120) : user.name;
    const phone = req.body.phone !== undefined ? sanitizeString(req.body.phone, 30) : user.phone;
    const wardNumber = req.body.wardNumber ? parseWardNumber(req.body.wardNumber) : user.wardNumber;
    const isActive = typeof req.body.isActive === 'boolean' ? req.body.isActive : user.isActive;

    user.name = name;
    user.phone = phone;
    if (wardNumber) user.wardNumber = wardNumber;
    user.isActive = isActive;
    user.updatedBy = req.user._id;
    await user.save();

    await updateFirebaseAuthUser(user.firebaseUid, {
      displayName: name,
      disabled: !isActive,
    }).catch(() => {});

    if (user.role === 'admin') {
      await Provider.findOneAndUpdate(
        { userId: user._id },
        { fullName: name, mobileNumber: phone, wardNumber: user.wardNumber, isActive, updatedBy: req.user._id }
      );
    } else if (user.role === 'farmer') {
      await Farmer.findOneAndUpdate(
        { userId: user._id },
        { fullName: name, mobileNumber: phone, wardNumber: user.wardNumber, isActive, updatedBy: req.user._id }
      );
    }

    await recordAuditLog({
      req,
      action: 'USER_UPDATED',
      resourceType: 'User',
      resourceId: user._id,
      details: `Updated user ${user.email} (active=${isActive})`,
    });

    res.json({ user });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update user account.' });
  }
};

export const deleteUserAccount = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    if (user.role === 'superadmin') {
      return res.status(403).json({ message: 'Super Admin accounts cannot be deleted.' });
    }

    await deleteFirebaseAuthUser(user.firebaseUid).catch(() => {});
    if (user.role === 'admin') {
      await Provider.deleteOne({ userId: user._id });
    } else if (user.role === 'farmer') {
      await Farmer.deleteOne({ userId: user._id });
    }
    await User.deleteOne({ _id: user._id });

    await recordAuditLog({
      req,
      action: 'USER_DELETED',
      resourceType: 'User',
      resourceId: user._id,
      details: `Deleted ${user.role} account ${user.email}`,
    });

    res.json({ message: 'User account deleted successfully.' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete user account.' });
  }
};
