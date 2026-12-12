const { Worker, UnrecoverableError } = require('bullmq');
const env = require('../config/env');
const { WhatsAppApiError } = require('../integrations/whatsapp');
const WhatsAppMessage = require('../modules/whatsapp/whatsappMessage.model');
const { getClient } = require('../modules/whatsapp/whatsapp.credentials');
const { makeScope } = require('../modules/accounts/scope');
const { WHATSAPP_QUEUE_NAME } = require('./whatsapp.queue');
const { createWorkerConnection } = require('./redis');

let worker = null;

async function markFailed(log, error, attempts) {
  log.status = 'failed';
  log.attempts = attempts;
  log.error = {
    code: error.code ?? null,
    message: String(error.message || 'Unknown error').slice(0, 500),
    retryable: error.retryable ?? false,
  };
  await log.save();
}

/**
 * Sends one queued message.
 *  - success                      -> status "sent"
 *  - rate limited by Meta         -> pause the whole queue briefly, retry without using an attempt
 *  - temporary failure            -> BullMQ retries with exponential backoff
 *  - permanent failure / last try -> status "failed", no more retries
 */
async function processSendJob(job, activeWorker) {
  const log = await WhatsAppMessage.findById(job.data.logId);
  if (!log) throw new UnrecoverableError('Message record no longer exists');

  // A retry after a crash, or a duplicate job: never send twice.
  if (log.status !== 'queued') return { skipped: true, status: log.status };

  const attemptNumber = job.attemptsMade + 1;
  const isLastAttempt = attemptNumber >= (job.opts.attempts || 1);

  let client;
  try {
    // The account is stored on the message; old jobs (before multi-account) fall back to it too.
    client = await getClient(makeScope(log.admin, log.account || job.data.accountId));
  } catch (error) {
    // Credentials missing/removed: retrying will not help.
    await markFailed(log, { message: error.message, retryable: false }, attemptNumber);
    throw new UnrecoverableError(error.message);
  }

  try {
    const result = await client.send(log.to, log.body, { replyTo: log.replyTo });
    log.status = 'sent';
    log.waMessageId = result.messageId;
    log.sentAt = new Date();
    log.attempts = attemptNumber;
    log.error = undefined;
    await log.save();
    return { messageId: result.messageId };
  } catch (error) {
    if (error instanceof WhatsAppApiError && error.isRateLimit) {
      // Back off the whole queue; this does not count as a failed attempt.
      await activeWorker.rateLimit(10000);
      throw Worker.RateLimitError();
    }

    const retryable = error instanceof WhatsAppApiError && error.retryable;
    if (!retryable || isLastAttempt) {
      await markFailed(log, error, attemptNumber);
      throw new UnrecoverableError(error.message);
    }

    // Will be retried - keep it queued but remember why it failed.
    log.attempts = attemptNumber;
    log.error = {
      code: error.code ?? null,
      message: String(error.message).slice(0, 500),
      retryable: true,
    };
    await log.save();
    throw error;
  }
}

function startWhatsAppWorker() {
  if (worker) return worker;

  worker = new Worker(WHATSAPP_QUEUE_NAME, (job) => processSendJob(job, worker), {
    connection: createWorkerConnection(),
    concurrency: env.queue.concurrency,
    limiter: { max: env.queue.rateLimitMax, duration: env.queue.rateLimitDurationMs },
  });

  worker.on('error', () => {
    // Redis connection errors are logged (throttled) by the redis helper.
  });
  worker.on('failed', (job, error) => {
    if (error instanceof UnrecoverableError || job?.attemptsMade >= (job?.opts?.attempts || 1)) {
      console.warn(`[whatsapp-worker] job ${job?.id} failed permanently: ${error.message}`);
    }
  });

  console.log(
    `[whatsapp-worker] started (concurrency ${env.queue.concurrency}, ` +
      `${env.queue.rateLimitMax} jobs / ${env.queue.rateLimitDurationMs}ms)`
  );
  return worker;
}

async function stopWhatsAppWorker() {
  if (worker) {
    const current = worker;
    worker = null;
    await current.close();
  }
}

module.exports = { startWhatsAppWorker, stopWhatsAppWorker, processSendJob };
