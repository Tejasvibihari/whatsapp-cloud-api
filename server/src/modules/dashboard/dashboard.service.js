const mongoose = require('mongoose');
const WhatsAppMessage = require('../whatsapp/whatsappMessage.model');
const Conversation = require('../conversations/conversation.model');
const Campaign = require('../campaigns/campaign.model');
const campaignService = require('../campaigns/campaign.service');
const Lead = require('../leads/lead.model');
const Flow = require('../flows/flow.model');
const FlowSession = require('../flows/flowSession.model');
const Admin = require('../admin/admin.model');

const TZ = 'Asia/Kolkata';
const DAY_MS = 24 * 3600 * 1000;
const DAYS = 14;

// Plain-language names for common Cloud API error codes.
const ERROR_LABELS = {
  131026: 'Recipient not on WhatsApp',
  131047: '24-hour window expired',
  131049: 'Meta marketing limit for this user',
  131048: 'Spam rate limit',
  131050: 'Customer stopped marketing messages',
  131051: 'Unsupported message type',
  131052: 'Media download failed',
  131053: 'Media upload failed',
  131056: 'Too many messages to one number',
  131008: 'Required parameter missing',
  131009: 'Parameter value not valid',
  132000: 'Template variable count mismatch',
  132001: 'Template not found or not approved',
  132005: 'Template text too long',
  132007: 'Template format policy violated',
  132012: 'Template parameter format mismatch',
  132015: 'Template paused for low quality',
  132016: 'Template disabled',
  130429: 'Throughput limit reached',
  130472: 'Number in a Meta experiment',
  131000: 'Something went wrong at Meta',
  131005: 'Access denied',
  131031: 'Business account locked',
  133010: 'Phone number not registered',
  190: 'Access token expired',
  100: 'Invalid parameter',
};

/** YYYY-MM-DD in India time. */
const dayKey = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: TZ });

function startOfDayIST(daysAgo) {
  const key = dayKey(Date.now() - daysAgo * DAY_MS);
  return new Date(`${key}T00:00:00+05:30`);
}

const emptyCounts = () => ({ sent: 0, delivered: 0, read: 0, failed: 0 });

/** Outbound counts per day. "Sent" = every message we tried to send (so failed ⊂ sent). */
async function dailyOutbound(match, since) {
  const rows = await WhatsAppMessage.aggregate([
    { $match: { ...match, direction: { $ne: 'in' }, status: { $ne: 'queued' }, createdAt: { $gte: since } } },
    { $group: { _id: { day: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: TZ } }, status: '$status' }, n: { $sum: 1 } } },
  ]);
  const byDay = new Map();
  for (const r of rows) {
    const c = byDay.get(r._id.day) || emptyCounts();
    c.sent += r.n;
    if (r._id.status === 'delivered' || r._id.status === 'read') c.delivered += r.n;
    if (r._id.status === 'read') c.read += r.n;
    if (r._id.status === 'failed') c.failed += r.n;
    byDay.set(r._id.day, c);
  }
  return byDay;
}

async function failureReasons(match, since) {
  const rows = await WhatsAppMessage.aggregate([
    { $match: { ...match, direction: { $ne: 'in' }, status: 'failed', createdAt: { $gte: since } } },
    { $group: { _id: '$error.code', n: { $sum: 1 }, message: { $last: '$error.message' } } },
    { $sort: { n: -1 } },
    { $limit: 6 },
  ]);
  return rows.map((r) => ({
    code: r._id ?? '—',
    label: ERROR_LABELS[r._id] || (r.message ? String(r.message).slice(0, 80) : 'Unknown error'),
    count: r.n,
  }));
}

/**
 * Message stats for one admin (adminId) or the whole platform (null, super admin).
 * Last 7 days are compared with the 7 days before.
 */
async function overview(adminId) {
  const match = adminId ? { admin: new mongoose.Types.ObjectId(String(adminId)) } : {};
  const owner = adminId ? { admin: adminId } : {};
  const since = startOfDayIST(DAYS - 1);
  const weekAgo = startOfDayIST(6);
  const dayAgo = new Date(Date.now() - DAY_MS);

  const [byDay, reasons, received, newChats, openChats, totalChats] = await Promise.all([
    dailyOutbound(match, since),
    failureReasons(match, weekAgo),
    WhatsAppMessage.countDocuments({ ...owner, direction: 'in', createdAt: { $gte: weekAgo } }),
    Conversation.countDocuments({ ...owner, createdAt: { $gte: weekAgo } }),
    Conversation.countDocuments({ ...owner, lastInboundAt: { $gte: dayAgo } }),
    Conversation.countDocuments(owner),
  ]);

  const dailyVolume = Array.from({ length: DAYS }, (_, i) => {
    const date = startOfDayIST(DAYS - 1 - i);
    return { date: date.toISOString(), ...(byDay.get(dayKey(date)) || emptyCounts()) };
  });
  const sum = (rows) => rows.reduce((acc, r) => ({ sent: acc.sent + r.sent, delivered: acc.delivered + r.delivered, read: acc.read + r.read, failed: acc.failed + r.failed }), emptyCounts());

  const result = {
    range: { from: dailyVolume[0].date, to: new Date().toISOString(), days: DAYS },
    summary: {
      periodLabel: 'Last 7 days',
      compareLabel: 'vs previous 7 days',
      current: sum(dailyVolume.slice(7)),
      previous: sum(dailyVolume.slice(0, 7)),
    },
    dailyVolume,
    failureReasons: reasons,
    activity: { received, newChats, openChats, totalChats },
    hasData: dailyVolume.some((d) => d.sent > 0) || totalChats > 0,
  };

  if (adminId) {
    const [campaigns, leads, activeFlows, botRuns] = await Promise.all([
      campaignService.listCampaigns(adminId),
      Lead.countDocuments({ admin: adminId }),
      Flow.countDocuments({ admin: adminId, status: 'active' }),
      FlowSession.countDocuments({ admin: adminId, createdAt: { $gte: weekAgo } }),
    ]);
    result.recentCampaigns = campaigns.filter((c) => c.status !== 'draft').slice(0, 5);
    Object.assign(result.activity, { leads, activeFlows, botRuns });
  } else {
    // Platform view: how each business is using it.
    const [admins, perAdmin, campaignsWeek] = await Promise.all([
      Admin.find().select('name email businessName isActive lastLoginAt createdAt').sort({ createdAt: -1 }).lean(),
      WhatsAppMessage.aggregate([
        { $match: { direction: { $ne: 'in' }, status: { $ne: 'queued' }, createdAt: { $gte: weekAgo } } },
        { $group: { _id: '$admin', sent: { $sum: 1 }, failed: { $sum: { $cond: [{ $eq: ['$status', 'failed'] }, 1, 0] } } } },
      ]),
      Campaign.countDocuments({ createdAt: { $gte: weekAgo } }),
    ]);
    const usage = new Map(perAdmin.map((r) => [String(r._id), r]));
    result.admins = admins.map((a) => ({
      id: String(a._id),
      name: a.name,
      businessName: a.businessName || '',
      email: a.email || '',
      isActive: a.isActive !== false,
      lastLoginAt: a.lastLoginAt,
      sent7d: usage.get(String(a._id))?.sent || 0,
      failed7d: usage.get(String(a._id))?.failed || 0,
    }));
    Object.assign(result.activity, {
      admins: admins.length,
      activeAdmins: admins.filter((a) => a.isActive !== false).length,
      campaigns: campaignsWeek,
    });
  }
  return result;
}

module.exports = { overview, ERROR_LABELS };
