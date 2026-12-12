const { Queue } = require('bullmq');
const env = require('../config/env');
const { createProducerConnection } = require('./redis');

const WHATSAPP_QUEUE_NAME = 'whatsapp-messages';
const SEND_JOB = 'send-message';
const ENQUEUE_TIMEOUT_MS = 5000;

let queue = null;

/**
 * Lazily created so the API still boots (and non-queue endpoints still work)
 * when Redis is down.
 */
function getWhatsAppQueue() {
  if (!queue) {
    queue = new Queue(WHATSAPP_QUEUE_NAME, {
      connection: createProducerConnection(),
      defaultJobOptions: {
        attempts: env.queue.attempts,
        backoff: { type: 'exponential', delay: env.queue.backoffDelayMs },
        removeOnComplete: { age: 24 * 3600, count: 5000 },
        removeOnFail: { age: 7 * 24 * 3600 },
      },
    });
    queue.on('error', () => {
      // Connection errors are already logged by the redis helper.
    });
  }
  return queue;
}

/**
 * Jobs carry only ids. The message content lives in WhatsAppMessage and the
 * access token is read from the database when the job runs, so neither is
 * ever written to Redis.
 *
 * @param {{ logId: string, adminId: string, accountId: string }[]} items
 */
async function enqueueSendJobs(items) {
  if (items.length === 0) return [];

  const adding = getWhatsAppQueue().addBulk(
    items.map(({ logId, adminId, accountId }) => ({
      name: SEND_JOB,
      data: { logId: String(logId), adminId: String(adminId), accountId: accountId ? String(accountId) : null },
      opts: { jobId: `wa-${logId}` },
    }))
  );

  // BullMQ waits for the Redis connection before failing, so cap the wait:
  // callers get a clear error instead of a request that hangs.
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('Timed out connecting to Redis')), ENQUEUE_TIMEOUT_MS);
  });
  try {
    return await Promise.race([adding, timeout]);
  } finally {
    clearTimeout(timer);
    adding.catch(() => {}); // avoid an unhandled rejection if it fails after the timeout
  }
}

async function closeWhatsAppQueue() {
  if (queue) {
    const current = queue;
    queue = null;
    await current.close();
  }
}

module.exports = {
  WHATSAPP_QUEUE_NAME,
  SEND_JOB,
  getWhatsAppQueue,
  enqueueSendJobs,
  closeWhatsAppQueue,
};
