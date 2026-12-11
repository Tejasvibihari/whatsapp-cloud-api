// Standalone queue worker: `npm run worker`
// Use this when RUN_QUEUE_WORKER=false on the API so workers scale independently.
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const { startWhatsAppWorker, stopWhatsAppWorker } = require('./queues/whatsapp.worker');

async function main() {
  await connectDB();
  startWhatsAppWorker();

  const shutdown = async (signal) => {
    console.log(`${signal} received, shutting down worker`);
    await stopWhatsAppWorker();
    await mongoose.disconnect();
    process.exit(0);
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((error) => {
  console.error('Failed to start worker:', error.message);
  process.exit(1);
});
