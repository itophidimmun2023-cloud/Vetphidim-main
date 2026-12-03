import AuditLog from '../models/AuditLog.js';

export const recordAuditLog = async ({ req, actor, action, resourceType, resourceId = '', details = '' }) => {
  try {
    const user = actor || req?.user;
    await AuditLog.create({
      actorUserId: user?._id || null,
      actorName: user?.name || 'System',
      actorRole: user?.role || 'system',
      action,
      resourceType,
      resourceId: String(resourceId || ''),
      details,
      ipAddress: req?.ip || req?.headers?.['x-forwarded-for'] || '',
    });
  } catch (error) {
    console.error('[AuditService] Failed to write audit log:', error.message);
  }
};
