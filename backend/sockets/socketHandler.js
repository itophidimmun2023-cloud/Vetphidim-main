import { Server } from 'socket.io';
import { isDbConnected } from '../config/db.js';
import { verifyFirebaseToken } from '../config/firebase.js';
import Provider from '../models/Provider.js';
import User from '../models/User.js';
import { isMongoAccessToken, verifyAccessToken } from '../services/authTokenService.js';

let ioInstance = null;

export const initSocketIO = (httpServer, allowedOrigins) => {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  ioInstance.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) {
        socket.isPublicMapViewer = true;
        return next();
      }
      if (!isDbConnected()) {
        socket.isPublicMapViewer = true;
        return next();
      }
      let user;
      if (isMongoAccessToken(token)) {
        const payload = verifyAccessToken(token);
        user = await User.findOne({ _id: payload.sub, isActive: true });
      } else {
        const decoded = await verifyFirebaseToken(token);
        user = await User.findOne({ firebaseUid: decoded.uid, isActive: true });
      }
      if (!user) {
        socket.isPublicMapViewer = true;
        return next();
      }
      socket.user = user;
      if (user.role === 'admin') {
        const provider = await Provider.findOne({ userId: user._id });
        if (provider) socket.providerId = provider._id.toString();
      }
      next();
    } catch {
      socket.isPublicMapViewer = true;
      next();
    }
  });

  ioInstance.on('connection', (socket) => {
    socket.join('public:map');

    if (socket.user) {
      const userId = socket.user._id.toString();
      const role = socket.user.role;

      socket.join(`user:${userId}`);
      socket.join(`role:${role}`);
      if (socket.providerId) {
        socket.join(`provider:${socket.providerId}`);
      }

      socket.emit('connected', { userId, role });
    } else {
      socket.emit('connected', { publicMap: true });
    }
  });

  return ioInstance;
};

export const getIO = () => ioInstance;

export const emitToUser = (userId, event, payload) => {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${userId.toString()}`).emit(event, payload);
};

export const emitToRole = (role, event, payload) => {
  if (!ioInstance || !role) return;
  ioInstance.to(`role:${role}`).emit(event, payload);
};

export const emitPublicProviderEvent = (event, payload) => {
  if (!ioInstance || !payload) return;
  ioInstance.to('public:map').emit(event, payload);
};
