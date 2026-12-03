import express from 'express';
import {
  createAnimal,
  deleteAnimal,
  getAnimals,
  updateAnimal,
} from '../controllers/animalController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateObjectIdParam } from '../middleware/validationMiddleware.js';

const router = express.Router();

router.use(authenticate);

router.get('/', authorizeRoles('superadmin', 'admin', 'farmer'), getAnimals);
router.post('/', authorizeRoles('superadmin', 'farmer'), createAnimal);
router.put('/:id', validateObjectIdParam('id'), authorizeRoles('superadmin', 'farmer'), updateAnimal);
router.delete('/:id', validateObjectIdParam('id'), authorizeRoles('superadmin', 'farmer'), deleteAnimal);

export default router;
