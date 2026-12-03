import express from 'express';
import {
  createBooking,
  deleteBooking,
  getBookings,
  updateBookingStatus,
} from '../controllers/bookingController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateObjectIdParam } from '../middleware/validationMiddleware.js';

const router = express.Router();

router.use(authenticate);

router.get('/', authorizeRoles('superadmin', 'admin', 'farmer'), getBookings);
router.post('/', authorizeRoles('farmer'), createBooking);
router.put(
  '/:id/status',
  validateObjectIdParam('id'),
  authorizeRoles('superadmin', 'admin', 'farmer'),
  updateBookingStatus
);
router.delete('/:id', validateObjectIdParam('id'), authorizeRoles('superadmin', 'farmer'), deleteBooking);

export default router;
