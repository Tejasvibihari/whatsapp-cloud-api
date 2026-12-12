const crypto = require('crypto');
const ApiError = require('../../utils/ApiError');
const { WhatsAppApiError, buildMessageBody, normalizeRecipient } = require('../../integrations/whatsapp');
const { enqueueSendJobs } = require('../../queues/whatsapp.queue');
const WhatsAppMessage = require('./whatsappMessage.model');
const { getClient } = require('./whatsapp.credentials');
const { own } = require('../accounts/scope');

const MAX_BULK_RECIPIENTS = 1000;

/** Turns a Meta failure into an HTTP error. Never 401 - the dashboard logs users out on 401. */
function toHttpError(error) {
  if (!(error instanceof WhatsAppApiError)) return error;

  if (error.isAuthError) {
    return new ApiError(
      422,
      'WhatsApp rejected the access token. It may be expired or missing permissions - update it in Settings.'
    );
  }
  return new ApiError(error.retryable ? 502 : 422, error.message, [
    ...(error.code ? [`WhatsApp error code ${error.code}`] : []),
  ]);
}

/** Text shown for an outbound message in the inbox. */
function previewText(body) {
  if (body.type === 'text') return body.text.body;
  if (body.type === 'template') return `Template: ${body.template.name}`;
  if (body.type === 'interactive') return body.interactive?.body?.text || 'Interactive message';
  if (body.type === 'reaction') return `Reacted ${body.reaction.emoji}`;
  return body[body.type]?.caption || body.type.charAt(0).toUpperCase() + body.type.slice(1);
}

function errorFields(error) {
  return {
    code: error.code ?? null,
    message: String(error.message || 'Unknown error').slice(0, 500),
    retryable: error.retryable ?? null,
  };
}

async function verifyConnection(scope) {
  const client = await getClient(scope);
  try {
    const info = await client.getPhoneNumberInfo();
    return {
      phoneNumberId: client.phoneNumberId,
      displayPhoneNumber: info.display_phone_number ?? null,
      verifiedName: info.verified_name ?? null,
      qualityRating: info.quality_rating ?? null,
      nameStatus: info.name_status ?? null,
    };
  } catch (error) {
    throw toHttpError(error);
  }
}

/**
 * Sends one message immediately (no queue) and records it.
 * `spec` is the friendly message spec - see buildMessageBody().
 */
async function sendNow(scope, to, spec, { source = 'api', batchId = null, replyTo = null } = {}) {
  const recipient = normalizeRecipient(to);
  if (!recipient) throw new ApiError(400, `Invalid WhatsApp number: ${to}`);

  const body = buildMessageBody(spec);
  const client = await getClient(scope);

  const log = await WhatsAppMessage.create({
    ...own(scope),
    batchId,
    source,
    to: recipient,
    type: body.type,
    body,
    text: previewText(body),
    replyTo,
  });

  try {
    const result = await client.send(recipient, body, { replyTo });
    log.status = 'sent';
    log.waMessageId = result.messageId;
    log.sentAt = new Date();
    log.attempts = 1;
    await log.save();
    return log;
  } catch (error) {
    log.status = 'failed';
    log.attempts = 1;
    if (error instanceof WhatsAppApiError) log.error = errorFields(error);
    await log.save();
    throw toHttpError(error);
  }
}

/**
 * Queues many messages. Each recipient is validated on its own: bad numbers
 * are returned in `rejected` instead of failing the whole request.
 *
 * @param recipients  array of "9198..." or { to, components? } (components only for templates)
 * @param spec        friendly message spec shared by all recipients
 */
async function enqueueBulk(scope, recipients, spec, { source = 'api', batchId } = {}) {
  if (!Array.isArray(recipients) || recipients.length === 0) {
    throw new ApiError(400, 'recipients must be a non-empty array');
  }
  if (recipients.length > MAX_BULK_RECIPIENTS) {
    throw new ApiError(400, `A single request can queue at most ${MAX_BULK_RECIPIENTS} recipients`);
  }

  const baseBody = buildMessageBody(spec); // validates the spec once
  await getClient(scope); // fail fast when credentials are missing

  const finalBatchId = batchId || crypto.randomUUID();
  const seen = new Set();
  const rejected = [];
  const docs = [];

  for (const entry of recipients) {
    const rawTo = typeof entry === 'object' && entry !== null ? entry.to : entry;
    const to = normalizeRecipient(rawTo);

    if (!to) {
      rejected.push({ to: rawTo ?? null, reason: 'Invalid phone number' });
      continue;
    }
    if (seen.has(to)) {
      rejected.push({ to, reason: 'Duplicate recipient' });
      continue;
    }
    seen.add(to);

    let body = baseBody;
    if (spec.type === 'template' && entry && typeof entry === 'object' && entry.components) {
      body = buildMessageBody({ ...spec, components: entry.components });
    }

    docs.push({ ...own(scope), batchId: finalBatchId, source, to, type: body.type, body, text: previewText(body) });
  }

  if (docs.length === 0) {
    throw new ApiError(400, 'No valid recipients', rejected.slice(0, 20).map((r) => `${r.to}: ${r.reason}`));
  }

  const logs = await WhatsAppMessage.insertMany(docs);

  try {
    await enqueueSendJobs(logs.map((log) => ({ logId: log._id, adminId: scope.admin, accountId: scope.account })));
  } catch (error) {
    await WhatsAppMessage.updateMany(
      { ...own(scope), batchId: finalBatchId, status: 'queued' },
      { $set: { status: 'failed', 'error.message': 'Queue unavailable - message was not sent', 'error.retryable': true } }
    );
    console.error('[whatsapp] failed to enqueue batch', finalBatchId, error.message);
    throw new ApiError(503, 'Message queue is unavailable right now. Nothing was sent - please try again shortly.');
  }

  return { batchId: finalBatchId, total: recipients.length, queued: logs.length, rejected };
}

async function getBatchStatus(scope, batchId) {
  const rows = await WhatsAppMessage.aggregate([
    { $match: { ...own(scope), batchId } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);

  if (rows.length === 0) throw new ApiError(404, 'Batch not found');

  const counts = { queued: 0, sent: 0, delivered: 0, read: 0, failed: 0 };
  for (const row of rows) counts[row._id] = row.count;
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);

  const failedSamples = counts.failed
    ? await WhatsAppMessage.find({ ...own(scope), batchId, status: 'failed' })
        .select('to error')
        .limit(20)
        .lean()
    : [];

  return {
    batchId,
    total,
    counts,
    finished: counts.queued === 0,
    failedSamples: failedSamples.map((m) => ({ to: m.to, error: m.error?.message ?? null, code: m.error?.code ?? null })),
  };
}

module.exports = {
  MAX_BULK_RECIPIENTS,
  toHttpError,
  errorFields,
  verifyConnection,
  sendNow,
  enqueueBulk,
  getBatchStatus,
};
