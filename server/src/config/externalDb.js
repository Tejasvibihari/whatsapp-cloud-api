const mongoose = require('mongoose');
const env = require('./env');

let externalConn = null;
let lastError = null;

async function connectExternalDB() {
  if (!env.externalDbUri) {
    console.log('[external-db] EXTERNAL_DB_URI not set - skipping');
    return null;
  }

  try {
    externalConn = mongoose.createConnection(env.externalDbUri, {
      serverSelectionTimeoutMS: 5000,
    });

    externalConn.on('error', (err) => {
      lastError = err.message;
      console.error(`[external-db] Error: ${err.message}`);
    });

    externalConn.on('disconnected', () => {
      console.warn('[external-db] Disconnected');
    });

    await externalConn.asPromise();
    lastError = null;
    console.log(`[external-db] Connected to ${externalConn.name} (${externalConn.host})`);
    return externalConn;
  } catch (error) {
    lastError = error.message;
    console.warn(`[external-db] Connection failed: ${error.message}`);
    return null;
  }
}

async function disconnectExternalDB() {
  if (externalConn) {
    await externalConn.close();
    externalConn = null;
  }
}

function getExternalDb() {
  return externalConn;
}

function getExternalDbStatus() {
  const configured = Boolean(env.externalDbUri);
  const connected = Boolean(externalConn && externalConn.readyState === 1);

  return {
    configured,
    connected,
    status: !configured ? 'not_configured' : connected ? 'connected' : 'disconnected',
    dbName: externalConn?.name || null,
    host: externalConn?.host || null,
    error: connected ? null : lastError,
  };
}

module.exports = {
  connectExternalDB,
  disconnectExternalDB,
  getExternalDb,
  getExternalDbStatus,
};
