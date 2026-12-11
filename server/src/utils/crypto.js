const crypto = require('crypto');
const env = require('../config/env');

const PREFIX = 'enc:v1:';
const IV_LENGTH = 12;
const TAG_LENGTH = 16;

let warnedAboutDevKey = false;

function getKey() {
  const raw = env.encryptionKey;

  if (!raw) {
    if (env.nodeEnv === 'production') {
      throw new Error('ENCRYPTION_KEY must be set in production');
    }
    if (!warnedAboutDevKey) {
      warnedAboutDevKey = true;
      console.warn(
        '[crypto] ENCRYPTION_KEY is not set - using an insecure development key. ' +
          'Set ENCRYPTION_KEY (openssl rand -hex 32) before storing real credentials.'
      );
    }
    return crypto.createHash('sha256').update('insecure-development-key').digest();
  }

  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, 'hex');
  }
  return crypto.createHash('sha256').update(raw).digest();
}

function isEncrypted(value) {
  return typeof value === 'string' && value.startsWith(PREFIX);
}

/** AES-256-GCM. Output: enc:v1:<base64(iv | authTag | ciphertext)> */
function encrypt(plainText) {
  if (!plainText) return '';
  if (isEncrypted(plainText)) return plainText;

  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv('aes-256-gcm', getKey(), iv);
  const encrypted = Buffer.concat([cipher.update(String(plainText), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return PREFIX + Buffer.concat([iv, tag, encrypted]).toString('base64');
}

/**
 * Values without the enc:v1: prefix are treated as legacy plaintext and
 * returned unchanged, so tokens saved before encryption existed keep working.
 */
function decrypt(value) {
  if (!value) return '';
  if (!isEncrypted(value)) return value;

  const buffer = Buffer.from(value.slice(PREFIX.length), 'base64');
  const iv = buffer.subarray(0, IV_LENGTH);
  const tag = buffer.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH);
  const data = buffer.subarray(IV_LENGTH + TAG_LENGTH);

  const decipher = crypto.createDecipheriv('aes-256-gcm', getKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

module.exports = { encrypt, decrypt, isEncrypted };
