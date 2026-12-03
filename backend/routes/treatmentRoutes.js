import express from 'express';
import {
  createTreatment,
  getTreatmentById,
  getTreatments,
} from '../controllers/treatmentController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateObjectIdParam } from '../middleware/validationMiddleware.js';

const router = express.Router();

router.use(authenticate);
router.get('/', authorizeRoles('superadmin', 'admin'), getTreatments);
router.post('/', authorizeRoles('admin'), createTreatment);
router.get('/:id', validateObjectIdParam('id'), authorizeRoles('superadmin', 'admin'), getTreatmentById);

export default router;
