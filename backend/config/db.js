import mongoose from 'mongoose';

let isConnecting = false;
let retryTimer = null;
let lastDbError = null;

const getCleanMongoUri = () => {
  let uri = process.env.MONGODB_URI?.trim() || '';
  if (uri.startsWith('MONGODB_URI=')) {
    uri = uri.slice('MONGODB_URI='.length).trim();
  }
  if (
    (uri.startsWith('"') && uri.endsWith('"')) ||
    (uri.startsWith("'") && uri.endsWith("'"))
  ) {
    uri = uri.slice(1, -1).trim();
  }
  return uri;
};

export const isDbConfigured = () => {
  return getCleanMongoUri().length > 0;
};

export const isDbConnected = () => {
  return mongoose.connection.readyState === 1;
};

export const getLastDbError = () => lastDbError;

const sanitizeDbError = (error) => {
  const rawMsg = String(error?.message || 'Connection failed');
  const scrubbed = rawMsg.replace(/mongodb(\+srv)?:\/\/\S+/gi, 'mongodb://<redacted>');

  if (/whitelisted|Server selection timed out|ENOTFOUND|ECONNREFUSED|ETIMEDOUT|querySrv/i.test(scrubbed)) {
    return `Atlas network unreachable (${scrubbed.slice(0, 140)})`;
  }
  if (/Authentication failed|bad auth/i.test(scrubbed)) {
    return 'MongoDB authentication failed (verify username/password in MONGODB_URI)';
  }
  if (/Invalid scheme|\bURI\b|EAI_AGAIN/i.test(scrubbed)) {
    return `Invalid MONGODB_URI format (${scrubbed.slice(0, 140)})`;
  }
  return `${error?.name || 'Error'}: ${scrubbed.slice(0, 140)}`;
};

const extractDbNameFromUri = (uri) => {
  try {
    const withoutQuery = uri.split('?')[0];
    const parts = withoutQuery.split('/');
    // mongodb+srv://user:pass@host/<dbName> -> parts.length >= 4
    const candidate = parts.length >= 4 ? parts[3].trim() : '';
    return candidate || 'phidim_ai_db';
  } catch {
    return 'phidim_ai_db';
  }
};

export const connectDB = async (onConnected) => {
  const uri = getCleanMongoUri();
  if (!uri) {
    lastDbError = 'MONGODB_URI is not configured';
    console.warn('[MongoDB] MONGODB_URI is not set. Database endpoints will return setup instructions until configured.');
    return false;
  }

  if (mongoose.connection.readyState === 1) {
    lastDbError = null;
    return true;
  }

  if (isConnecting) {
    return false;
  }

  try {
    isConnecting = true;
    mongoose.set('strictQuery', true);
    const dbName = extractDbNameFromUri(uri);
    await mongoose.connect(uri, {
      dbName,
      serverSelectionTimeoutMS: 10000,
      family: 4,
    });
    lastDbError = null;
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    console.log(`[MongoDB] Connected to database "${mongoose.connection.name}"`);
    if (typeof onConnected === 'function') {
      await onConnected();
    }
    return true;
  } catch (error) {
    lastDbError = sanitizeDbError(error);
    console.warn('[MongoDB] Connection warning (will retry):', lastDbError);
    if (!retryTimer) {
      retryTimer = setTimeout(() => {
        retryTimer = null;
        connectDB(onConnected);
      }, 15000);
    }
    return false;
  } finally {
    isConnecting = false;
  }
};
