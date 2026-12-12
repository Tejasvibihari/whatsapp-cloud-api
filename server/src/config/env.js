function toInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const env = {
  port: process.env.PORT || 5000,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongoUri:
    process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/whatsapp-cloud-platform',
  externalDbUri: process.env.EXTERNAL_DB_URI || '',

  // Company (external) database behaviour used by flows and audiences.
  company: {
    // Flows may create / cancel orders in the company database only when this is "true".
    // The EXTERNAL_DB_URI user then needs write access to the "orders" collection.
    writesEnabled: process.env.EXTERNAL_DB_WRITES_ENABLED === 'true',
    // Company phones are usually stored without a country code (e.g. 9876543210).
    defaultCountryCode: (process.env.COMPANY_DEFAULT_COUNTRY_CODE || '91').replace(/\D/g, ''),
    // Prefix for order ids created from WhatsApp, e.g. WA2612110042.
    orderIdPrefix: process.env.COMPANY_ORDER_ID_PREFIX || 'WA',
    timezoneOffset: process.env.COMPANY_TZ_OFFSET || '+05:30',
  },
  jwtSuperAdminSecret:
    process.env.JWT_SUPER_ADMIN_SECRET || 'dev_super_admin_secret',
  jwtAdminSecret: process.env.JWT_ADMIN_SECRET || 'dev_admin_secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  superAdminSignupPin: process.env.SUPER_ADMIN_SIGNUP_PIN || '',
  nodeEnv: process.env.NODE_ENV || 'development',

  // Used to encrypt secrets stored in MongoDB (e.g. the WhatsApp access token).
  // Generate one with: openssl rand -hex 32
  encryptionKey: process.env.ENCRYPTION_KEY || '',

  redisUrl: process.env.REDIS_URL || 'redis://127.0.0.1:6379',

  whatsapp: {
    graphApiBaseUrl:
      process.env.WHATSAPP_GRAPH_API_BASE_URL || 'https://graph.facebook.com',
    graphApiVersion: process.env.WHATSAPP_GRAPH_API_VERSION || 'v21.0',
    requestTimeoutMs: toInt(process.env.WHATSAPP_REQUEST_TIMEOUT_MS, 15000),
    // Meta calls GET /api/v1/webhooks/whatsapp with this token when you set up the
    // webhook. An admin's own "webhookVerifyToken" setting is accepted too.
    webhookVerifyToken: process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || '',
    // Meta App Secret. When set, every webhook POST must carry a valid
    // X-Hub-Signature-256 header. Strongly recommended in production.
    // Numbers from different Meta apps: list every app secret, comma separated.
    appSecret: process.env.WHATSAPP_APP_SECRET || '',
    // Meta App ID, used to upload template header images/videos/PDFs. Optional:
    // when empty it is looked up from the access token.
    appId: process.env.WHATSAPP_APP_ID || process.env.META_APP_ID || '',
  },

  queue: {
    // Run the queue worker inside the API process. Set to "false" and start
    // `npm run worker` separately when you want to scale the worker on its own.
    embeddedWorker: process.env.RUN_QUEUE_WORKER !== 'false',
    concurrency: toInt(process.env.WHATSAPP_QUEUE_CONCURRENCY, 10),
    // Max jobs started per window, across all workers (global limiter).
    rateLimitMax: toInt(process.env.WHATSAPP_QUEUE_RATE_MAX, 40),
    rateLimitDurationMs: toInt(process.env.WHATSAPP_QUEUE_RATE_DURATION_MS, 1000),
    attempts: toInt(process.env.WHATSAPP_QUEUE_ATTEMPTS, 5),
    backoffDelayMs: toInt(process.env.WHATSAPP_QUEUE_BACKOFF_MS, 5000),
  },
};

module.exports = env;
