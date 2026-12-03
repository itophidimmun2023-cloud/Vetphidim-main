import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let firebaseInitialized = false;
let serviceAccountMode = false;

const loadAppletConfig = () => {
  try {
    const candidates = [
      path.resolve(__dirname, '../../firebase-applet-config.json'),
      path.resolve(process.cwd(), 'firebase-applet-config.json'),
      path.resolve(process.cwd(), '../firebase-applet-config.json'),
    ];
    const configPath = candidates.find((p) => fs.existsSync(p));
    if (!configPath) return null;
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    if (!parsed?.projectId || parsed.projectId === 'remixed-project-id') return null;
    return parsed;
  } catch {
    return null;
  }
};

const normalizePrivateKey = (rawKey) => {
  if (!rawKey || typeof rawKey !== 'string') return '';
  let key = rawKey.trim();

  // Handle if user pasted an entire service account JSON into FIREBASE_PRIVATE_KEY
  if (key.startsWith('{') && key.endsWith('}')) {
    try {
      const parsed = JSON.parse(key);
      if (parsed?.private_key && typeof parsed.private_key === 'string') {
        key = parsed.private_key.trim();
      }
    } catch {
      // Not valid JSON; proceed with PEM normalization
    }
  }

  // Strip accidental surrounding quotes from .env / Secrets input
  if (
    (key.startsWith('"') && key.endsWith('"')) ||
    (key.startsWith("'") && key.endsWith("'"))
  ) {
    key = key.slice(1, -1).trim();
  }

  // Support escaped newlines (\\n or \n) and CRLF
  key = key.replace(/\\\\n/g, '\n').replace(/\\n/g, '\n').replace(/\r\n/g, '\n');

  const pemMatch = key.match(
    /(-----BEGIN [A-Z ]*PRIVATE KEY-----)([\s\S]*?)(-----END [A-Z ]*PRIVATE KEY-----)/
  );
  if (!pemMatch) {
    return '';
  }

  const header = pemMatch[1];
  const footer = pemMatch[3];
  // Reconstruct clean 64-char PEM lines in case whitespace/spaces replaced newlines
  const body = pemMatch[2].replace(/\s+/g, '');
  if (!body || body.length < 64) {
    return '';
  }
  const wrappedBody = body.match(/.{1,64}/g)?.join('\n') || body;
  return `${header}\n${wrappedBody}\n${footer}\n`;
};

export const hasFirebaseServiceAccount = () => {
  return Boolean(
    process.env.FIREBASE_PROJECT_ID?.trim() &&
      process.env.FIREBASE_CLIENT_EMAIL?.trim() &&
      normalizePrivateKey(process.env.FIREBASE_PRIVATE_KEY)
  );
};

export const isFirebaseAdminConfigured = () => {
  if (hasFirebaseServiceAccount()) return true;
  const appletConfig = loadAppletConfig();
  return Boolean(appletConfig?.projectId);
};

export const initFirebaseAdmin = () => {
  const existingApps = getApps();
  if (firebaseInitialized || existingApps.length > 0) {
    firebaseInitialized = true;
    return existingApps[0] || getApp();
  }

  const appletConfig = loadAppletConfig();

  if (hasFirebaseServiceAccount()) {
    try {
      const privateKey = normalizePrivateKey(process.env.FIREBASE_PRIVATE_KEY);
      const app = initializeApp({
        credential: cert({
          projectId: process.env.FIREBASE_PROJECT_ID.trim(),
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL.trim(),
          privateKey,
        }),
      });
      firebaseInitialized = true;
      serviceAccountMode = true;
      console.log('[Firebase Admin] Initialized with Service Account credentials');
      return app;
    } catch (error) {
      console.warn(
        '[Firebase Admin] Service Account key could not be parsed; falling back to project token verifier:',
        error.message
      );
    }
  }

  if (appletConfig?.projectId) {
    try {
      const app = initializeApp({
        projectId: appletConfig.projectId,
      });
      firebaseInitialized = true;
      serviceAccountMode = false;
      console.log(`[Firebase Admin] Initialized token verifier for project ${appletConfig.projectId}`);
      return app;
    } catch (error) {
      console.error('[Firebase Admin] Project initialization error:', error.message);
      return null;
    }
  }

  console.warn(
    '[Firebase Admin] No Firebase project configured. Token verification disabled until configured.'
  );
  return null;
};

export const verifyFirebaseToken = async (idToken) => {
  if (!firebaseInitialized) {
    initFirebaseAdmin();
  }
  if (!firebaseInitialized) {
    const err = new Error('Firebase Authentication is not configured on the server.');
    err.statusCode = 503;
    throw err;
  }
  return getAuth().verifyIdToken(idToken);
};

export const createFirebaseAuthUser = async ({ email, password, displayName }) => {
  if (!firebaseInitialized) {
    initFirebaseAdmin();
  }
  if (!password) {
    return null;
  }
  if (!firebaseInitialized || !serviceAccountMode) {
    const error = new Error(
      'Firebase Admin service account credentials are required to create email/password accounts. Configure FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY.'
    );
    error.statusCode = 503;
    throw error;
  }
  return getAuth().createUser({
    email,
    password,
    displayName,
    emailVerified: false,
  });
};

export const updateFirebaseAuthUser = async (uid, updates) => {
  if (!firebaseInitialized) {
    initFirebaseAdmin();
  }
  if (!firebaseInitialized || !serviceAccountMode || !uid) return null;
  return getAuth().updateUser(uid, updates);
};

export const deleteFirebaseAuthUser = async (uid) => {
  if (!firebaseInitialized) {
    initFirebaseAdmin();
  }
  if (!firebaseInitialized || !serviceAccountMode || !uid) return null;
  return getAuth().deleteUser(uid);
};
