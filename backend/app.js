import cors from 'cors';
import express from 'express';
import http from 'http';
import { connectDB, getLastDbError, isDbConfigured, isDbConnected } from './config/db.js';
import { initFirebaseAdmin, isFirebaseAdminConfigured } from './config/firebase.js';
import adminMetaRoutes from './routes/adminMetaRoutes.js';
import aiServiceRoutes from './routes/aiServiceRoutes.js';
import animalRoutes from './routes/animalRoutes.js';
import authRoutes from './routes/authRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import farmerRoutes from './routes/farmerRoutes.js';
import providerRoutes from './routes/providerRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import treatmentRoutes from './routes/treatmentRoutes.js';
import userRoutes from './routes/userRoutes.js';
import { ensureInitialWardsAndSettings } from './services/seedWardsService.js';
import { initSocketIO } from './sockets/socketHandler.js';

export const createBackendApp = async ({ enableSockets = true } = {}) => {
  const app = express();
  const server = enableSockets ? http.createServer(app) : null;

  // Trust proxy headers in Cloud Run / reverse-proxy deployments
  app.set('trust proxy', 1);

  const allowedOrigins = [
    process.env.CLIENT_URL,
    process.env.APP_URL,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ].map((origin) => (origin || '').trim().replace(/\/$/, '')).filter(Boolean);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true, limit: '5mb' }));

  app.get('/api/health', (req, res) => {
    res.json({ ok: true });
  });

  // Health & System Configuration Status (never exposes secrets)
  app.get('/api/system/status', (req, res) => {
    res.json({
      ok: true,
      municipality: 'Phidim Municipality',
      mongoConfigured: isDbConfigured(),
      mongoConnected: isDbConnected(),
      mongoStatusReason: isDbConnected() ? null : getLastDbError(),
      firebaseAdminConfigured: isFirebaseAdminConfigured(),
    });
  });

  // REST API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/farmers', farmerRoutes);
  app.use('/api/providers', providerRoutes);
  app.use('/api/animals', animalRoutes);
  app.use('/api/bookings', bookingRoutes);
  app.use('/api/ai-services', aiServiceRoutes);
  app.use('/api/treatments', treatmentRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api', adminMetaRoutes);

  // Global API Error Handler (e.g. multer file upload limits)
  app.use('/api', (err, req, res, next) => {
    if (err) {
      return res.status(err.statusCode || 400).json({ message: err.message || 'API request error.' });
    }
    next();
  });

  initFirebaseAdmin();
  await connectDB(ensureInitialWardsAndSettings);
  if (server) {
    initSocketIO(server, allowedOrigins);
  }

  return { app, server, allowedOrigins };
};
