import express from 'express';
import {
  createUserAccount,
  deleteUserAccount,
  getUsers,
  updateUserAccount,
} from '../controllers/userController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateObjectIdParam } from '../middleware/validationMiddleware.js';

const router = express.Router();

router.use(authenticate, authorizeRoles('superadmin'));

router.get('/', getUsers);
router.post('/', createUserAccount);
router.put('/:id', validateObjectIdParam('id'), updateUserAccount);
router.delete('/:id', validateObjectIdParam('id'), deleteUserAccount);

export default router;
