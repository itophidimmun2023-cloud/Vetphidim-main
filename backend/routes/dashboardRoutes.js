import express from 'express';
import {
  getFarmerDashboard,
  getProviderDashboard,
  getSuperAdminDashboard,
} from '../controllers/dashboardController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(authenticate);

router.get('/superadmin', authorizeRoles('superadmin'), getSuperAdminDashboard);
router.get('/provider', authorizeRoles('admin'), getProviderDashboard);
router.get('/farmer', authorizeRoles('farmer'), getFarmerDashboard);

export default router;
