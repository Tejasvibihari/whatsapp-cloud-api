require('dotenv').config();
const mongoose = require('mongoose');
const env = require('./config/env');
const connectDB = require('./config/db');
const { seedDefaultPlans } = require('./modules/plans/plan.seed');
const { connectExternalDB, disconnectExternalDB } = require('./config/externalDb');
const app = require('./app');
const { startWhatsAppWorker, stopWhatsAppWorker } = require('./queues/whatsapp.worker');
const { closeWhatsAppQueue } = require('./queues/whatsapp.queue');
const { startCampaignScheduler, stopCampaignScheduler } = require('./modules/campaigns/campaign.service');
const { migrateAll: migrateAccounts } = require('./modules/accounts/account.service');

async function startServer() {
  try {
    await connectDB();
    await seedDefaultPlans();
    await connectExternalDB();
    // Multi-account upgrade: old single credentials -> default WhatsApp account.
    await migrateAccounts().catch((error) => console.error('[accounts] migration failed:', error.message));
    const server = app.listen(env.port, () => {
      console.log(`Server listening on port ${env.port}`);
    });

    if (env.queue.embeddedWorker) {
      startWhatsAppWorker();
    }
    // Starts scheduled broadcasts when their time comes.
    startCampaignScheduler();

    const shutdown = async (signal) => {
      console.log(`${signal} received, shutting down`);
      server.close();
      stopCampaignScheduler();
      await stopWhatsAppWorker();
      await closeWhatsAppQueue();
      await disconnectExternalDB();
      await mongoose.disconnect();
      process.exit(0);
    };
    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
}

startServer();
