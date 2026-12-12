const mongoose = require('mongoose');
const ApiError = require('../../utils/ApiError');
const WhatsAppMessage = require('../whatsapp/whatsappMessage.model');
const { enqueueBulk, MAX_BULK_RECIPIENTS } = require('../whatsapp/whatsapp.service');
const Conversation = require('../conversations/conversation.model');
const companyService = require('../company/company.service');
const templateService = require('../templates/template.service');
const leadService = require('../leads/lead.service');
const Campaign = require('./campaign.model');
const { makeScope, own, ownMeta, withNumber } = require('../accounts/scope');
const WhatsAppAccount = require('../accounts/account.model');

const DAY_MS = 24 * 3600 * 1000;
const MIN_SCHEDULE_LEAD_MS = 60 * 1000;
const editorName = (user) => user?.name || user?.email || 'Admin';

function assertObjectId(id) {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, 'Campaign not found');
}

async function findOwned(scope, id) {
  assertObjectId(id);
  const campaign = await Campaign.findOne({ _id: id, ...ownMeta(scope) });
  if (!campaign) throw new ApiError(404, 'Campaign not found');
  return campaign;
}

/* --------------------------------------------------------------------- DTO */

function toCampaignDTO(c, stats) {
  return {
    id: String(c._id),
    name: c.name,
    templateId: `${c.template.name}:${c.template.language}`,
    templateName: c.template.name,
    template: c.template,
    variables: c.variables || [],
    language: c.template.language,
    audienceSources: c.audience.sources || [],
    audience: [c.audience.label].filter(Boolean),
    recipients: c.recipients,
    skipped: c.skipped || 0,
    status: c.status,
    // "Send time" column: when it went (or will go) out.
    scheduledAt: c.scheduledAt || c.startedAt || null,
    startedAt: c.startedAt,
    completedAt: c.completedAt,
    stats: stats || null,
    failureReason: c.failureReason,
    createdBy: c.createdBy,
    createdAt: c.createdAt,
    fromAccountId: c.account ? String(c.account) : null,
  };
}

/** Delivery counts per batch, from the message rows. */
async function statsFor(scope, batchIds) {
  const ids = batchIds.filter(Boolean);
  if (ids.length === 0) return new Map();
  const rows = await WhatsAppMessage.aggregate([
    { $match: { ...ownMeta(scope), batchId: { $in: ids } } },
    { $group: { _id: { batch: '$batchId', status: '$status' }, count: { $sum: 1 } } },
  ]);
  const raw = new Map();
  for (const r of rows) {
    const counts = raw.get(r._id.batch) || { queued: 0, sent: 0, delivered: 0, read: 0, failed: 0 };
    counts[r._id.status] = (counts[r._id.status] || 0) + r.count;
    raw.set(r._id.batch, counts);
  }
  const out = new Map();
  for (const [batch, c] of raw) {
    // Each count includes the messages that went further: a read message was also delivered and sent.
    out.set(batch, {
      queued: c.queued,
      sent: c.sent + c.delivered + c.read,
      delivered: c.delivered + c.read,
      read: c.read,
      failed: c.failed,
      total: c.queued + c.sent + c.delivered + c.read + c.failed,
    });
  }
  return out;
}

/* ---------------------------------------------------------------- audience */

function contactsQuery(scope, days) {
  const q = { ...own(scope) };
  const n = Number(days);
  if (Number.isFinite(n) && n > 0) q.lastInboundAt = { $gte: new Date(Date.now() - n * DAY_MS) };
  return q;
}

/** How many inbox contacts each "messaged within" option reaches. */
async function contactAudiences(scope) {
  const [all, d30, d7, d1] = await Promise.all([
    Conversation.countDocuments(contactsQuery(scope)),
    Conversation.countDocuments(contactsQuery(scope, 30)),
    Conversation.countDocuments(contactsQuery(scope, 7)),
    Conversation.countDocuments(contactsQuery(scope, 1)),
  ]);
  return { all, days30: d30, days7: d7, days1: d1 };
}

/** Everyone the campaign should reach right now: [{ waId, name }] (may repeat a number across sources). */
async function resolveAudience(scope, audience) {
  const sel = audience.selection || {};
  const recipients = [];
  let skipped = 0;
  if (sel.company) {
    const r = await companyService.resolveRecipients(sel.company);
    recipients.push(...r.recipients);
    skipped += r.skipped;
  }
  if (sel.companyLeads) {
    const r = await companyService.resolveCompanyLeadRecipients(sel.companyLeads);
    recipients.push(...r.recipients);
    skipped += r.skipped;
  }
  if (sel.leads) {
    const r = await leadService.resolveRecipients(scope.admin, sel.leads);
    recipients.push(...r.recipients);
  }
  if (sel.contacts) {
    const rows = await Conversation.find(contactsQuery(scope, sel.contacts.days)).select('waId name').lean();
    recipients.push(...rows.map((r) => ({ waId: r.waId, name: r.name || '' })));
  }
  return { recipients, skipped };
}

const ids = (list, max) => (Array.isArray(list) ? list : []).filter((id) => mongoose.isValidObjectId(id)).slice(0, max);
const text = (v) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 100) : undefined);

/** "Pick these" or "everyone matching, except these" for a paged list (company users, leads). */
function normalizePick(s, idKey, filterKeys) {
  if (!s || typeof s !== 'object') return null;
  if (s.all) {
    const out = { all: true, exclude: ids(s.exclude, 5000) };
    for (const k of ['search', ...filterKeys]) out[k] = text(s[k]);
    return out;
  }
  const picked = ids(s[idKey], 50000);
  return picked.length ? { [idKey]: picked } : null;
}

function normalizeAudience(input) {
  const sel = input?.selection || {};
  const selection = {};
  const company = normalizePick(sel.company, 'userIds', ['city']);
  const leads = normalizePick(sel.leads, 'ids', ['tag', 'city']);
  const companyLeads = normalizePick(sel.companyLeads, 'ids', ['status', 'city', 'source']);
  if (company) selection.company = company;
  if (companyLeads) selection.companyLeads = companyLeads;
  if (leads) selection.leads = leads;
  if (sel.contacts && [0, 1, 7, 30].includes(Number(sel.contacts.days))) selection.contacts = { days: Number(sel.contacts.days) };

  const sources = Object.keys(selection);
  if (sources.length === 0) throw new ApiError(400, 'Choose who receives the broadcast.');

  const contactsLabel = (d) => (d ? `inbox contacts from the last ${d === 1 ? '24 hours' : `${d} days`}` : 'all inbox contacts');
  const fallback = [company && 'company customers', companyLeads && 'Repairo Moto leads', leads && 'leads', selection.contacts && contactsLabel(selection.contacts.days)].filter(Boolean).join(' + ');
  const label = String(input.label || '').trim().slice(0, 300) || fallback.charAt(0).toUpperCase() + fallback.slice(1);
  return { label, sources, selection };
}

/* --------------------------------------------------------------- variables */

// WhatsApp rejects empty parameters and ones with new lines, tabs or 5+ spaces.
const cleanParam = (v) => String(v ?? '').replace(/[\n\r\t]+/g, ' ').replace(/ {4,}/g, '   ').trim().slice(0, 1000);

function normalizeVariables(input, count) {
  const list = Array.isArray(input) ? input : [];
  const out = [];
  for (let i = 0; i < count; i += 1) {
    const v = list[i] || {};
    const kind = ['text', 'name', 'first_name'].includes(v.kind) ? v.kind : 'text';
    const value = cleanParam(v.value);
    if (!value) {
      throw new ApiError(400, kind === 'text' ? `Fill in variable {{${i + 1}}}.` : `Add a fallback for {{${i + 1}}}, used when a customer has no name.`);
    }
    out.push({ kind, value });
  }
  return out;
}

function paramsFor(variables, recipient) {
  return variables.map((v) => {
    if (v.kind === 'text') return v.value;
    const name = cleanParam(recipient.name);
    if (!name || name === 'Customer') return v.value;
    return v.kind === 'first_name' ? name.split(' ')[0] : name;
  });
}

/* ------------------------------------------------------------------ launch */

/**
 * Resolves the audience and queues one message per customer. The campaign is
 * already marked "sending". Never throws: problems end up on the campaign.
 */
async function launch(campaign) {
  // Broadcasts always go out from the account they were created on.
  const scope = makeScope(campaign.admin, campaign.account);
  try {
    // The template may have been paused or edited on Meta since the campaign was made.
    await templateService.findSendable(scope, campaign.template.name, campaign.template.language);

    const { recipients, skipped } = await resolveAudience(scope, campaign.audience);
    const unique = [...new Map(recipients.map((r) => [r.waId, r])).values()];
    campaign.skipped = skipped;
    if (unique.length === 0) {
      campaign.recipients = 0;
      campaign.status = 'failed';
      campaign.failureReason = 'No one in the audience has a valid WhatsApp number.';
      await campaign.save();
      return campaign;
    }

    campaign.batchId = campaign.batchId || `cmp-${campaign._id}`;
    campaign.recipients = unique.length;
    campaign.startedAt = campaign.startedAt || new Date();
    await campaign.save();

    const spec = { type: 'template', name: campaign.template.name, language: campaign.template.language };
    const vars = campaign.variables || [];
    let queued = 0;
    let rejected = 0;
    let lastError = null;
    for (let i = 0; i < unique.length; i += MAX_BULK_RECIPIENTS) {
      const chunk = unique.slice(i, i + MAX_BULK_RECIPIENTS).map((r) =>
        vars.length
          ? { to: r.waId, components: [{ type: 'body', parameters: paramsFor(vars, r).map((text) => ({ type: 'text', text })) }] }
          : r.waId
      );
      try {
        const result = await enqueueBulk(scope, chunk, spec, { source: 'broadcast', batchId: campaign.batchId });
        queued += result.queued;
        rejected += result.rejected.length;
      } catch (error) {
        lastError = error;
        rejected += chunk.length;
        if (error.statusCode === 503 || error.statusCode === 400) break; // queue down / credentials missing: later chunks fail too
      }
    }

    campaign.skipped = skipped + rejected;
    if (queued === 0) {
      campaign.status = 'failed';
      campaign.failureReason = lastError?.message || 'No message could be queued.';
    } else if (lastError) {
      campaign.failureReason = `Only ${queued} of ${unique.length} messages were queued: ${lastError.message}`;
    }
    await campaign.save();
  } catch (error) {
    campaign.status = 'failed';
    campaign.failureReason = error.message || 'The broadcast could not start.';
    await campaign.save();
  }
  return campaign;
}

/* ---------------------------------------------------------------- service */

async function listCampaigns(scope) {
  // Every broadcast of the selected Meta account, whichever of its numbers sent it.
  const rows = await Campaign.find({ ...ownMeta(scope) }).sort({ createdAt: -1 }).limit(500).lean();
  const stats = await statsFor(scope, rows.map((c) => c.batchId));

  // A sending campaign is complete once nothing is left in the queue.
  const done = rows.filter((c) => c.status === 'sending' && c.batchId && stats.get(c.batchId) && stats.get(c.batchId).queued === 0);
  if (done.length) {
    const now = new Date();
    await Campaign.updateMany({ _id: { $in: done.map((c) => c._id) }, status: 'sending' }, { $set: { status: 'completed', completedAt: now } });
    for (const c of done) Object.assign(c, { status: 'completed', completedAt: now });
  }
  return rows.map((c) => toCampaignDTO(c, stats.get(c.batchId)));
}

async function getCampaign(scope, id) {
  const c = await findOwned(scope, id);
  const stats = await statsFor(scope, [c.batchId]);
  const failedSamples = c.batchId
    ? await WhatsAppMessage.find({ admin: scope.admin, account: c.account, batchId: c.batchId, status: 'failed' }).select('to error').limit(20).lean()
    : [];
  return {
    ...toCampaignDTO(c.toObject(), stats.get(c.batchId)),
    failedSamples: failedSamples.map((m) => ({ to: m.to, error: m.error?.message || null })),
  };
}

async function createCampaign(selected, body, user) {
  if (!selected.account) throw new ApiError(400, 'Connect a Meta account in Settings before creating broadcasts.');
  // "Send from": any number of the selected Meta account (default: the selected number).
  const scope = withNumber(selected, body?.fromAccountId);
  if (!scope) throw new ApiError(400, 'Choose a number of the selected Meta account to send from.');
  const from = await WhatsAppAccount.findOne({ _id: scope.account, admin: scope.admin }).select('onMeta displayNumber').lean();
  if (from && from.onMeta === false) throw new ApiError(400, `${from.displayNumber || 'This number'} is no longer on the Meta account. Choose another number.`);
  const name = String(body?.name || '').trim().slice(0, 120);
  if (!name) throw new ApiError(400, 'Give the campaign a name.');

  const [tplName, tplLang] = String(body?.templateId || '').split(':');
  if (!tplName || !tplLang) throw new ApiError(400, 'Choose a template.');
  const template = await templateService.findSendable(scope, tplName, tplLang);
  const variables = normalizeVariables(body.variables, template.variableCount);
  const audience = normalizeAudience(body.audience);

  let scheduledAt = null;
  if (!body.sendNow) {
    scheduledAt = new Date(body.scheduledAt);
    if (Number.isNaN(scheduledAt.getTime())) throw new ApiError(400, 'Pick when to send the campaign.');
    if (scheduledAt.getTime() < Date.now() + MIN_SCHEDULE_LEAD_MS) throw new ApiError(400, 'Pick a time in the future.');
  }

  const { recipients } = await resolveAudience(scope, audience);
  const count = new Set(recipients.map((r) => r.waId)).size;
  if (count === 0) throw new ApiError(400, 'No one in this audience has a valid WhatsApp number.');

  const campaign = await Campaign.create({
    ...own(scope),
    name,
    template: {
      name: template.name,
      language: template.language,
      category: template.category,
      header: template.header,
      body: template.body,
      footer: template.footer,
      buttons: template.buttons,
    },
    variables,
    audience,
    recipients: count,
    status: body.sendNow ? 'sending' : 'scheduled',
    scheduledAt,
    startedAt: body.sendNow ? new Date() : null,
    createdBy: editorName(user),
  });

  if (body.sendNow) await launch(campaign);
  return getCampaign(scope, campaign._id);
}

/** Scheduled -> back to draft. */
async function cancelCampaign(scope, id) {
  assertObjectId(id);
  const c = await Campaign.findOneAndUpdate(
    { _id: id, ...ownMeta(scope), status: 'scheduled' },
    { $set: { status: 'draft', scheduledAt: null } },
    { returnDocument: 'after' }
  );
  if (!c) throw new ApiError(409, 'Only scheduled campaigns can be cancelled.');
  return toCampaignDTO(c.toObject());
}

/** Sends a draft (a cancelled schedule) now. */
async function sendDraft(scope, id) {
  assertObjectId(id);
  const c = await Campaign.findOneAndUpdate(
    { _id: id, ...ownMeta(scope), status: 'draft' },
    { $set: { status: 'sending', startedAt: new Date(), failureReason: null } },
    { returnDocument: 'after' }
  );
  if (!c) throw new ApiError(409, 'Only drafts can be sent from here.');
  await launch(c);
  return getCampaign(scope, c._id);
}

async function deleteCampaign(scope, id) {
  const c = await findOwned(scope, id);
  if (c.status === 'sending') throw new ApiError(409, 'A campaign can’t be deleted while it is sending.');
  await c.deleteOne();
  return { id: String(c._id) };
}

/* -------------------------------------------------------------- scheduler */

let timer = null;
let ticking = false;

/** Starts every scheduled campaign whose time has come. */
async function runDueCampaigns() {
  if (ticking) return;
  ticking = true;
  try {
    for (;;) {
      const c = await Campaign.findOneAndUpdate(
        { status: 'scheduled', scheduledAt: { $lte: new Date() } },
        { $set: { status: 'sending', startedAt: new Date() } },
        { returnDocument: 'after', sort: { scheduledAt: 1 } }
      );
      if (!c) break;
      await launch(c);
    }
    // A restart in the middle of a launch leaves a campaign "sending" with nothing queued.
    await Campaign.updateMany(
      { status: 'sending', batchId: null, startedAt: { $lte: new Date(Date.now() - 10 * 60 * 1000) } },
      { $set: { status: 'failed', failureReason: 'The server restarted while the broadcast was starting. Nothing was sent.' } }
    );
  } catch (error) {
    console.error('[campaigns] scheduler error', error.message);
  } finally {
    ticking = false;
  }
}

function startCampaignScheduler(intervalMs = 30 * 1000) {
  if (timer) return;
  timer = setInterval(runDueCampaigns, intervalMs);
  timer.unref?.();
  runDueCampaigns();
}

function stopCampaignScheduler() {
  clearInterval(timer);
  timer = null;
}

module.exports = {
  listCampaigns,
  getCampaign,
  createCampaign,
  cancelCampaign,
  sendDraft,
  deleteCampaign,
  contactAudiences,
  runDueCampaigns,
  startCampaignScheduler,
  stopCampaignScheduler,
  _internal: { paramsFor, normalizeAudience, normalizeVariables },
};
