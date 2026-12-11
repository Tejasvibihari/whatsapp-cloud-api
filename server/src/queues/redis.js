const IORedis = require('ioredis');
const env = require('../config/env');

let lastErrorLog = 0;

function attachErrorLogger(connection, label) {
  connection.on('ready', () => {
    console.log(`[redis:${label}] Redis connected successfully`);
  });
  connection.on('error', (error) => {
    // ioredis emits an error on every failed reconnect - log at most every 10s.
    const now = Date.now();
    if (now - lastErrorLog > 10000) {
      lastErrorLog = now;
      console.error(`[redis:${label}] ${error.message}`);
    }
  });
  return connection;
}

/** Producer connection: fails fast when Redis is down instead of hanging API requests. */
function createProducerConnection() {
  return attachErrorLogger(
    new IORedis(env.redisUrl, { enableOfflineQueue: false, maxRetriesPerRequest: 1 }),
    'producer'
  );
}

/** Worker connection: BullMQ requires maxRetriesPerRequest = null. */
function createWorkerConnection() {
  return attachErrorLogger(new IORedis(env.redisUrl, { maxRetriesPerRequest: null }), 'worker');
}

module.exports = { createProducerConnection, createWorkerConnection };
