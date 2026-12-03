import { parsePagination, sanitizeString, validateCoordinates } from '../middleware/validationMiddleware.js';
import AuditLog from '../models/AuditLog.js';
import Notification from '../models/Notification.js';
import SystemSetting from '../models/SystemSetting.js';
import Ward from '../models/Ward.js';
import { recordAuditLog } from '../services/auditService.js';

export const getWards = async (req, res) => {
  try {
    const wards = await Ward.find().sort({ wardNumber: 1 }).lean();
    res.json({ data: wards });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load wards.' });
  }
};

export const updateWard = async (req, res) => {
  try {
    const ward = await Ward.findById(req.params.id);
    if (!ward) return res.status(404).json({ message: 'Ward not found.' });

    if (req.body.wardName) ward.wardName = sanitizeString(req.body.wardName, 120);
    if (req.body.officeLocation !== undefined) ward.officeLocation = sanitizeString(req.body.officeLocation, 160);
    if (req.body.contactPerson !== undefined) ward.contactPerson = sanitizeString(req.body.contactPerson, 120);
    if (req.body.contactPhone !== undefined) ward.contactPhone = sanitizeString(req.body.contactPhone, 30);
    if (req.body.totalHouseholds !== undefined) ward.totalHouseholds = Math.max(0, Number(req.body.totalHouseholds) || 0);
    if (req.body.livestockNote !== undefined) ward.livestockNote = sanitizeString(req.body.livestockNote, 250);
    if (typeof req.body.isActive === 'boolean') ward.isActive = req.body.isActive;

    if (req.body.lat !== undefined && req.body.lng !== undefined) {
      const coords = validateCoordinates(req.body.lat, req.body.lng);
      if (coords) ward.coordinates = coords;
    }

    ward.updatedBy = req.user._id;
    await ward.save();

    await recordAuditLog({
      req,
      action: 'WARD_UPDATED',
      resourceType: 'Ward',
      resourceId: ward._id,
      details: `Updated Ward ${ward.wardNumber} (${ward.wardName})`,
    });

    res.json({ ward });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update ward.' });
  }
};

export const getNotifications = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = { recipientUserId: req.user._id };
    const [items, total, unreadCount] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Notification.countDocuments(filter),
      Notification.countDocuments({ recipientUserId: req.user._id, isRead: false }),
    ]);

    res.json({
      data: items,
      unreadCount,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load notifications.' });
  }
};

export const markNotificationRead = async (req, res) => {
  try {
    await Notification.findOneAndUpdate(
      { _id: req.params.id, recipientUserId: req.user._id },
      { isRead: true }
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ message: 'Failed to mark notification as read.' });
  }
};

export const markAllNotificationsRead = async (req, res) => {
  try {
    await Notification.updateMany({ recipientUserId: req.user._id, isRead: false }, { isRead: true });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ message: 'Failed to mark all notifications as read.' });
  }
};

export const getAuditLogs = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};
    if (req.query.resourceType) filter.resourceType = sanitizeString(req.query.resourceType, 40);
    if (req.query.actorRole) filter.actorRole = sanitizeString(req.query.actorRole, 20);

    const [logs, total] = await Promise.all([
      AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      AuditLog.countDocuments(filter),
    ]);

    res.json({
      data: logs,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load audit logs.' });
  }
};

export const getSystemSettings = async (req, res) => {
  try {
    let settings = await SystemSetting.findOne({ key: 'global' }).lean();
    if (!settings) {
      settings = await SystemSetting.create({ key: 'global' });
    }
    res.json({ settings });
  } catch (error) {
    console.error('[SystemSettings] Failed to load system settings:', error);
    res.status(500).json({ message: 'Failed to load system settings.' });
  }
};

export const updateSystemSettings = async (req, res) => {
  try {
    const updates = {};
    if (req.body.municipalityName) updates.municipalityName = sanitizeString(req.body.municipalityName, 120);
    if (req.body.province) updates.province = sanitizeString(req.body.province, 80);
    if (req.body.district) updates.district = sanitizeString(req.body.district, 80);
    if (req.body.defaultServiceCharge !== undefined) {
      updates.defaultServiceCharge = Math.max(0, Number(req.body.defaultServiceCharge) || 0);
    }
    if (req.body.supportPhone !== undefined) updates.supportPhone = sanitizeString(req.body.supportPhone, 40);
    if (req.body.supportEmail !== undefined) updates.supportEmail = sanitizeString(req.body.supportEmail, 120);
    if (req.body.reportCertifierName !== undefined) {
      updates.reportCertifierName = sanitizeString(req.body.reportCertifierName, 120);
    }
    if (req.body.reportCertifierPosition !== undefined) {
      updates.reportCertifierPosition = sanitizeString(req.body.reportCertifierPosition, 120);
    }
    if (typeof req.body.allowFarmerSelfRegistration === 'boolean') {
      updates.allowFarmerSelfRegistration = req.body.allowFarmerSelfRegistration;
    }
    if (req.body.bookingReminderHours !== undefined) {
      updates.bookingReminderHours = Math.max(1, Number(req.body.bookingReminderHours) || 24);
    }
    updates.updatedBy = req.user._id;

    const settings = await SystemSetting.findOneAndUpdate(
      { key: 'global' },
      { $set: updates },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    );

    await recordAuditLog({
      req,
      action: 'SETTINGS_UPDATED',
      resourceType: 'SystemSetting',
      resourceId: settings._id,
      details: 'Updated Phidim Municipality system settings',
    });

    res.json({ settings });
  } catch (error) {
    console.error('[SystemSettings] Failed to update system settings:', error);
    res.status(500).json({ message: 'Failed to update system settings.' });
  }
};
