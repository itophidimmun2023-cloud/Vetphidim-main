import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { emitToUser } from '../sockets/socketHandler.js';

export const notifyUser = async ({ recipientUserId, recipientRole, title, message, type = 'system', relatedId = '' }) => {
  try {
    if (!recipientUserId) return null;
    const doc = await Notification.create({
      recipientUserId,
      recipientRole,
      title,
      message,
      type,
      relatedId: String(relatedId || ''),
    });
    emitToUser(recipientUserId, 'notification:new', doc);
    return doc;
  } catch (error) {
    console.error('[NotificationService] notifyUser error:', error.message);
    return null;
  }
};

export const notifyRole = async ({ role, title, message, type = 'system', relatedId = '' }) => {
  try {
    const users = await User.find({ role, isActive: true }).select('_id role');
    const created = [];
    for (const u of users) {
      const doc = await Notification.create({
        recipientUserId: u._id,
        recipientRole: u.role,
        title,
        message,
        type,
        relatedId: String(relatedId || ''),
      });
      emitToUser(u._id, 'notification:new', doc);
      created.push(doc);
    }
    return created;
  } catch (error) {
    console.error('[NotificationService] notifyRole error:', error.message);
    return [];
  }
};
