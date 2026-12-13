const AuditLog = require('./auditLog.model');

async function recordAudit({
  actor,
  action,
  targetType = '',
  targetId = '',
  targetLabel = '',
  details = '',
}) {
  try {
    await AuditLog.create({
      actorId: actor?._id || null,
      actorName: actor?.name || actor?.email || 'Super Admin',
      actorRole: actor?.role || 'super_admin',
      action,
      targetType,
      targetId: targetId ? String(targetId) : '',
      targetLabel,
      details,
    });
  } catch (err) {
    console.error('[audit] failed to record log:', err.message);
  }
}

async function listAuditLogs({ action, q, limit = 100 } = {}) {
  const filter = {};
  if (action) filter.action = action;
  if (q) {
    const regex = new RegExp(String(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { actorName: regex },
      { targetLabel: regex },
      { details: regex },
      { action: regex },
    ];
  }
  const rows = await AuditLog.find(filter)
    .sort({ createdAt: -1 })
    .limit(Math.min(Number(limit) || 100, 200))
    .lean();

  return rows.map((r) => ({
    ...r,
    id: r._id.toString(),
    actor: r.actorName,
    target: r.targetLabel || r.targetId || '—',
  }));
}

module.exports = { recordAudit, listAuditLogs };
