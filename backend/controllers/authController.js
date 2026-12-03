import Farmer from '../models/Farmer.js';
import SystemSetting from '../models/SystemSetting.js';
import User from '../models/User.js';
import { parseWardNumber, sanitizeString, validateCoordinates } from '../middleware/validationMiddleware.js';
import { createAccessToken } from '../services/authTokenService.js';
import { recordAuditLog } from '../services/auditService.js';
import { notifyRole } from '../services/notificationService.js';
import { hashPassword, verifyPassword } from '../services/passwordService.js';

const createFarmerProfile = async (req, user, fullName, mobileNumber, wardNumber) => {
  const province = sanitizeString(req.body.province || 'Koshi', 60);
  const district = sanitizeString(req.body.district || 'Panchthar', 60);
  const municipality = sanitizeString(req.body.municipality || 'Phidim Municipality', 80);
  const villageTole = sanitizeString(req.body.villageTole || '', 120);
  const address = sanitizeString(req.body.address || '', 250);
  const coords =
    req.body.latitude !== undefined && req.body.longitude !== undefined
      ? validateCoordinates(req.body.latitude, req.body.longitude)
      : null;

  const farmerData = {
    userId: user._id,
    fullName,
    mobileNumber,
    email: user.email,
    province,
    district,
    municipality,
    wardNumber,
    villageTole,
    address,
    createdBy: user._id,
    updatedBy: user._id,
  };

  if (coords) {
    farmerData.latitude = coords.lat;
    farmerData.longitude = coords.lng;
    farmerData.location = {
      type: 'Point',
      coordinates: [coords.lng, coords.lat],
    };
  }

  return Farmer.create(farmerData);
};

export const loginWithPassword = async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user || !user.passwordHash) {
      return res.status(409).json({
        code: 'LEGACY_FIREBASE_AUTH',
        message: 'Continue with your existing sign-in method.',
      });
    }

    if (!(await verifyPassword(password, user.passwordHash))) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }
    if (!user.isActive) {
      return res.status(403).json({
        message: 'Your account has been deactivated by Phidim Municipality administration.',
      });
    }

    res.json({ token: createAccessToken(user) });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      message: error.message || 'Unable to sign in. Please try again.',
    });
  }
};

export const getMe = async (req, res) => {
  try {
    req.user.lastLoginAt = new Date();
    await req.user.save();

    res.json({
      user: {
        _id: req.user._id,
        firebaseUid: req.user.firebaseUid,
        email: req.user.email,
        name: req.user.name,
        phone: req.user.phone,
        role: req.user.role,
        wardNumber: req.user.wardNumber,
        isActive: req.user.isActive,
        preferredLanguage: req.user.preferredLanguage,
      },
      farmerProfile: req.farmerProfile || null,
      providerProfile: req.providerProfile || null,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to retrieve user profile.' });
  }
};

export const registerFarmer = async (req, res) => {
  try {
    const setting = await SystemSetting.findOne({ key: 'global' });
    if (setting && setting.allowFarmerSelfRegistration === false) {
      return res.status(403).json({
        message: 'Self-registration is currently disabled. Please contact Phidim Municipality Livestock Office.',
      });
    }

    const decoded = req.firebaseUser;
    const existing = await User.findOne({ firebaseUid: decoded.uid });
    if (existing) {
      return res.status(409).json({ message: 'User profile already exists.' });
    }

    const fullName = sanitizeString(req.body.fullName || decoded.name || '', 120);
    const mobileNumber = sanitizeString(req.body.mobileNumber || '', 30);
    const wardNumber = parseWardNumber(req.body.wardNumber);

    if (!fullName || !mobileNumber || !wardNumber) {
      return res.status(400).json({
        message: 'Full name, mobile number, and valid Phidim ward number (1-14) are required.',
      });
    }

    // Strictly enforce 'farmer' role for public registration; never trust role from body
    const user = await User.create({
      firebaseUid: decoded.uid,
      email: (decoded.email || '').toLowerCase(),
      name: fullName,
      phone: mobileNumber,
      role: 'farmer',
      wardNumber,
      isActive: true,
    });

    const farmer = await createFarmerProfile(req, user, fullName, mobileNumber, wardNumber);

    await recordAuditLog({
      req,
      actor: user,
      action: 'FARMER_REGISTERED',
      resourceType: 'Farmer',
      resourceId: farmer._id,
      details: `Farmer ${fullName} registered in Ward ${wardNumber}`,
    });

    await notifyRole({
      role: 'superadmin',
      title: 'New Farmer Registered',
      message: `${fullName} (Ward ${wardNumber}) registered for AI services.`,
      type: 'account',
      relatedId: farmer._id,
    });

    res.status(201).json({
      user,
      farmerProfile: farmer,
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Failed to register farmer profile.' });
  }
};

export const registerFarmerWithPassword = async (req, res) => {
  let user;
  let farmer;
  try {
    const setting = await SystemSetting.findOne({ key: 'global' });
    if (setting && setting.allowFarmerSelfRegistration === false) {
      return res.status(403).json({
        message: 'Self-registration is currently disabled. Please contact Phidim Municipality Livestock Office.',
      });
    }

    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const fullName = sanitizeString(req.body.fullName, 120);
    const mobileNumber = sanitizeString(req.body.mobileNumber, 30);
    const wardNumber = parseWardNumber(req.body.wardNumber);

    if (!email || !fullName || !mobileNumber || !wardNumber) {
      return res.status(400).json({
        message: 'Full name, email, mobile number, and valid Phidim ward number (1-14) are required.',
      });
    }
    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({ message: 'Password must be between 8 and 128 characters.' });
    }
    if (await User.exists({ email })) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    user = await User.create({
      email,
      name: fullName,
      phone: mobileNumber,
      role: 'farmer',
      wardNumber,
      passwordHash: await hashPassword(password),
      isActive: true,
    });
    farmer = await createFarmerProfile(req, user, fullName, mobileNumber, wardNumber);

    await recordAuditLog({
      req,
      actor: user,
      action: 'FARMER_REGISTERED',
      resourceType: 'Farmer',
      resourceId: farmer._id,
      details: `Farmer ${fullName} registered in Ward ${wardNumber}`,
    });

    await notifyRole({
      role: 'superadmin',
      title: 'New Farmer Registered',
      message: `${fullName} (Ward ${wardNumber}) registered for AI services.`,
      type: 'account',
      relatedId: farmer._id,
    });

    res.status(201).json({ token: createAccessToken(user) });
  } catch (error) {
    if (user) {
      if (farmer) await Farmer.deleteOne({ _id: farmer._id });
      await User.deleteOne({ _id: user._id });
    }
    res.status(error.statusCode || 500).json({
      message: error.message || 'Failed to register farmer profile.',
    });
  }
};

export const updateLanguagePreference = async (req, res) => {
  try {
    const lang = req.body.preferredLanguage === 'ne' ? 'ne' : 'en';
    req.user.preferredLanguage = lang;
    await req.user.save();
    res.json({ preferredLanguage: req.user.preferredLanguage });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update language preference.' });
  }
};
