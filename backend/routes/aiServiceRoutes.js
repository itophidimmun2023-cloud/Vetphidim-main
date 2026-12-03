import express from 'express';
import multer from 'multer';
import {
  createAIService,
  deleteAIService,
  getAIServiceById,
  getAIServices,
  updateAIService,
} from '../controllers/aiServiceController.js';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { validateObjectIdParam } from '../middleware/validationMiddleware.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, WebP images or PDF documents (max 2MB) are allowed.'));
    }
  },
});

const router = express.Router();

router.use(authenticate);

router.get('/', authorizeRoles('superadmin', 'admin', 'farmer'), getAIServices);
router.post('/', authorizeRoles('superadmin', 'admin'), upload.single('attachment'), createAIService);
router.get('/:id', validateObjectIdParam('id'), authorizeRoles('superadmin', 'admin', 'farmer'), getAIServiceById);
router.put('/:id', validateObjectIdParam('id'), authorizeRoles('superadmin', 'admin'), upload.single('attachment'), updateAIService);
router.delete('/:id', validateObjectIdParam('id'), authorizeRoles('superadmin'), deleteAIService);

export default router;
