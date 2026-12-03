import express from 'express';
import {
  createProvider,
  deleteProvider,
  getNearbyProviders,
  getProviders,
  getPublicProviders,
  updateMyProviderLocation,
  updateProvider,
} from '../controllers/providerController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateObjectIdParam } from '../middleware/validationMiddleware.js';

const router = express.Router();

router.get('/public', getPublicProviders);

router.use(authenticate);

router.get('/nearby', authorizeRoles('superadmin', 'admin', 'farmer'), getNearbyProviders);
router.put('/location', authorizeRoles('admin'), updateMyProviderLocation);
router.get('/', authorizeRoles('superadmin', 'admin', 'farmer'), getProviders);
router.post('/', authorizeRoles('superadmin'), createProvider);
router.put('/:id', validateObjectIdParam('id'), authorizeRoles('superadmin', 'admin'), updateProvider);
router.delete('/:id', validateObjectIdParam('id'), authorizeRoles('superadmin'), deleteProvider);

export default router;
