import express from 'express';
import {
  createFarmer,
  deleteFarmer,
  getFarmerById,
  getFarmers,
  updateFarmer,
} from '../controllers/farmerController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateObjectIdParam } from '../middleware/validationMiddleware.js';

const router = express.Router();

router.use(authenticate);

router.get('/', authorizeRoles('superadmin', 'admin', 'farmer'), getFarmers);
router.post('/', authorizeRoles('superadmin'), createFarmer);
router.get('/:id', validateObjectIdParam('id'), authorizeRoles('superadmin', 'admin', 'farmer'), getFarmerById);
router.put('/:id', validateObjectIdParam('id'), authorizeRoles('superadmin', 'farmer'), updateFarmer);
router.delete('/:id', validateObjectIdParam('id'), authorizeRoles('superadmin'), deleteFarmer);

export default router;
