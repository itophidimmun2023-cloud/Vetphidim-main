import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createBackendApp } from './app.js';
import { isDbConnected } from './config/db.js';
import { isFirebaseAdminConfigured } from './config/firebase.js';
import AIService from './models/AIService.js';
import Booking from './models/Booking.js';
import Farmer from './models/Farmer.js';
import Provider from './models/Provider.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load backend/.env if present, otherwise fallback to root .env
const localEnvPath = path.resolve(__dirname, '.env');
const rootEnvPath = path.resolve(__dirname, '../.env');
if (fs.existsSync(localEnvPath)) {
  dotenv.config({ path: localEnvPath });
} else if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
} else {
  dotenv.config();
}

const PORT = Number(process.env.PORT) || 5000;
const FRONTEND_URL = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');

const startStandaloneBackend = async () => {
  const { app, server } = await createBackendApp();

  // Backend Server Dashboard Overview when accessed directly at http://localhost:5000/
  app.get('/', async (req, res) => {
    let stats = { providers: 0, availableProviders: 0, farmers: 0, pendingBookings: 0, aiServices: 0 };
    const dbOk = isDbConnected();
    if (dbOk) {
      const [providers, availableProviders, farmers, pendingBookings, aiServices] = await Promise.all([
        Provider.countDocuments({ isActive: true }),
        Provider.countDocuments({ isActive: true, availability: 'Available' }),
        Farmer.countDocuments(),
        Booking.countDocuments({ status: 'Pending' }),
        AIService.countDocuments(),
      ]).catch(() => [0, 0, 0, 0, 0]);
      stats = { providers, availableProviders, farmers, pendingBookings, aiServices };
    }

    const fbOk = isFirebaseAdminConfigured();

    res.type('html').send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Phidim Municipality Backend Dashboard & API</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #f8fafc; color: #0f172a; margin: 0; padding: 24px; }
    .wrap { max-width: 960px; margin: 0 auto; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 20px; margin-bottom: 16px; }
    h1 { margin: 0 0 6px 0; font-size: 20px; }
    p { margin: 0; color: #475569; font-size: 14px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; margin-top: 16px; }
    .stat { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; }
    .stat-label { font-size: 12px; color: #64748b; }
    .stat-val { font-size: 24px; font-weight: 700; margin-top: 4px; color: #0f172a; }
    .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; }
    .btn { display: inline-block; padding: 10px 14px; border-radius: 6px; font-size: 13px; font-weight: 600; text-decoration: none; border: 1px solid #cbd5e1; color: #0f172a; background: #fff; }
    .btn-primary { background: #15803d; border-color: #15803d; color: #fff; }
    code { background: #f1f5f9; padding: 2px 6px; border-radius: 4px; font-size: 12px; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="card">
      <h1>Phidim Municipality AI Service — Backend &amp; Admin Dashboard Hub</h1>
      <p>MongoDB Atlas: <strong>${dbOk ? 'Connected' : 'Disconnected'}</strong> · Firebase Auth Verifier: <strong>${fbOk ? 'Active' : 'Pending'}</strong> · Port: <code>${PORT}</code></p>
      <div class="actions">
        <a class="btn btn-primary" href="${FRONTEND_URL}/superadmin">Open Super Admin Dashboard</a>
        <a class="btn" href="${FRONTEND_URL}/provider">Open Provider Dashboard</a>
        <a class="btn" href="${FRONTEND_URL}/">Open Farmer Live Map</a>
        <a class="btn" href="/api/providers/public">Public Providers JSON</a>
      </div>
    </div>
    <div class="card">
      <h2 style="margin:0;font-size:15px;">Live Municipality Metrics</h2>
      <div class="grid">
        <div class="stat"><div class="stat-label">Active Providers</div><div class="stat-val">${stats.providers}</div></div>
        <div class="stat"><div class="stat-label">Available Now</div><div class="stat-val">${stats.availableProviders}</div></div>
        <div class="stat"><div class="stat-label">Registered Farmers</div><div class="stat-val">${stats.farmers}</div></div>
        <div class="stat"><div class="stat-label">Pending Bookings</div><div class="stat-val">${stats.pendingBookings}</div></div>
        <div class="stat"><div class="stat-label">Total AI Services</div><div class="stat-val">${stats.aiServices}</div></div>
      </div>
    </div>
  </div>
</body>
</html>`);
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[Backend] Phidim Municipality API & Socket.IO Server running on http://localhost:${PORT}`);
  });
};

startStandaloneBackend();
