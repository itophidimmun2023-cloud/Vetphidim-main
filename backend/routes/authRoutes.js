import express from 'express';
import rateLimit from 'express-rate-limit';
import {
  getMe,
  loginWithPassword,
  registerFarmer,
  registerFarmerWithPassword,
  updateLanguagePreference,
} from '../controllers/authController.js';
import { authenticate, requireDb, verifyFirebaseHeaderOnly } from '../middleware/authMiddleware.js';

const router = express.Router();
const passwordAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
});

router.get('/me', authenticate, getMe);
router.post('/password-login', requireDb, passwordAuthLimiter, loginWithPassword);
router.post('/register-farmer', requireDb, verifyFirebaseHeaderOnly, registerFarmer);
router.post('/register-farmer-password', requireDb, passwordAuthLimiter, registerFarmerWithPassword);
router.put('/language', authenticate, updateLanguagePreference);

export default router;
