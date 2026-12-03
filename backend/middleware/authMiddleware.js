import { isDbConnected } from '../config/db.js';
import { verifyFirebaseToken } from '../config/firebase.js';
import Farmer from '../models/Farmer.js';
import Provider from '../models/Provider.js';
import User from '../models/User.js';
import { isMongoAccessToken, verifyAccessToken } from '../services/authTokenService.js';

const DEFAULT_ADMIN_EMAIL = 'itophidimmun2023@gmail.com';

export const requireDb = (req, res, next) => {
  if (!isDbConnected()) {
    return res.status(503).json({
      message: 'MongoDB Atlas is not connected. Please configure MONGODB_URI in environment settings.',
      setupRequired: true,
    });
  }
  next();
};

export const verifyFirebaseHeaderOnly = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Missing or invalid Authorization header.' });
    }
    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({ message: 'Empty authentication token.' });
    }
    const decoded = await verifyFirebaseToken(token);
    req.firebaseUser = decoded;
    next();
  } catch (error) {
    const status = error.statusCode || 401;
    return res.status(status).json({
      message: status === 503 ? error.message : 'Invalid or expired Firebase authentication token.',
    });
  }
};

export const authenticate = async (req, res, next) => {
  if (!isDbConnected()) {
    return res.status(503).json({
      message: 'MongoDB Atlas is not connected. Please configure MONGODB_URI.',
      setupRequired: true,
    });
  }

  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Authentication required.' });
    }
    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({ message: 'Authentication token missing.' });
    }

    let user;
    if (isMongoAccessToken(token)) {
      const payload = verifyAccessToken(token);
      user = await User.findById(payload.sub);
      req.firebaseUser = null;
    } else {
      const decoded = await verifyFirebaseToken(token);
      req.firebaseUser = decoded;

      user = await User.findOne({ firebaseUid: decoded.uid });

      // Match pre-created user (e.g. Google email added by Super Admin) on first Google sign-in
      if (!user && decoded.email) {
        user = await User.findOne({ email: decoded.email.toLowerCase() });
        if (user && !user.firebaseUid) {
          user.firebaseUid = decoded.uid;
          await user.save();
        }
      }

      // Bootstrap Super Admin automatically for configured SUPERADMIN_EMAIL or initial project owner email
      if (!user && decoded.email) {
        const normalizedEmail = decoded.email.toLowerCase();
        const configuredAdmin = process.env.SUPERADMIN_EMAIL?.trim().toLowerCase();
        const isConfiguredAdmin = configuredAdmin && normalizedEmail === configuredAdmin;
        const isOwnerBootstrap =
          normalizedEmail === DEFAULT_ADMIN_EMAIL &&
          (await User.countDocuments({ role: 'superadmin' })) === 0;

        if (isConfiguredAdmin || isOwnerBootstrap) {
          user = await User.create({
            firebaseUid: decoded.uid,
            email: normalizedEmail,
            name: decoded.name || process.env.SUPERADMIN_NAME || 'Phidim Municipality Super Admin',
            role: 'superadmin',
            isActive: true,
          });
        }
      }
    }

    if (!user) {
      return res.status(404).json({
        message: 'User profile not registered in system.',
        needsRegistration: true,
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        message: 'Your account has been deactivated by Phidim Municipality administration.',
      });
    }

    let farmerProfile = null;
    let providerProfile = null;

    if (user.role === 'farmer') {
      farmerProfile = await Farmer.findOne({ userId: user._id });
    } else if (user.role === 'admin') {
      providerProfile = await Provider.findOne({ userId: user._id });
    }

    req.user = user;
    req.farmerProfile = farmerProfile;
    req.providerProfile = providerProfile;
    next();
  } catch (error) {
    const status = error.statusCode || 401;
    return res.status(status).json({
      message: status === 503 ? error.message : 'Authentication failed. Please sign in again.',
    });
  }
};

export const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Unauthorized.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
    }
    next();
  };
};
