import express from 'express';
import {
  getAuditLogs,
  getNotifications,
  getSystemSettings,
  getWards,
  markAllNotificationsRead,
  markNotificationRead,
  updateSystemSettings,
  updateWard,
} from '../controllers/adminMetaController.js';
import { authenticate, authorizeRoles, requireDb } from '../middleware/authMiddleware.js';
import { validateObjectIdParam } from '../middleware/validationMiddleware.js';

const router = express.Router();

// Publicly readable ward list for farmer registration form
router.get('/wards', requireDb, getWards);
router.put('/wards/:id', authenticate, authorizeRoles('superadmin'), validateObjectIdParam('id'), updateWard);

router.get('/notifications', authenticate, getNotifications);
router.put('/notifications/read-all', authenticate, markAllNotificationsRead);
router.put('/notifications/:id/read', authenticate, validateObjectIdParam('id'), markNotificationRead);

router.get('/audit-logs', authenticate, authorizeRoles('superadmin'), getAuditLogs);

router.get('/settings', authenticate, authorizeRoles('superadmin'), getSystemSettings);
router.put('/settings', authenticate, authorizeRoles('superadmin'), updateSystemSettings);

export default router;
