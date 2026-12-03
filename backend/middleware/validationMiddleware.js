import mongoose from 'mongoose';

export const sanitizeString = (val, maxLen = 500) => {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
};

export const isValidObjectId = (id) => {
  return typeof id === 'string' && mongoose.Types.ObjectId.isValid(id);
};

export const validateObjectIdParam = (paramName = 'id') => {
  return (req, res, next) => {
    const val = req.params[paramName];
    if (!isValidObjectId(val)) {
      return res.status(400).json({ message: `Invalid ${paramName} identifier.` });
    }
    next();
  };
};

export const parseWardNumber = (val) => {
  const num = Number(val);
  if (!Number.isInteger(num) || num < 1 || num > 14) return null;
  return num;
};

export const validateCoordinates = (lat, lng) => {
  const nLat = Number(lat);
  const nLng = Number(lng);
  if (
    Number.isNaN(nLat) ||
    Number.isNaN(nLng) ||
    nLat < -90 ||
    nLat > 90 ||
    nLng < -180 ||
    nLng > 180
  ) {
    return null;
  }
  return { lat: nLat, lng: nLng };
};

export const parsePagination = (query) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
};
