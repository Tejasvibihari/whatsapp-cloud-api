// Meta error codes grouped by how a sender should react.
// https://developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes
const RATE_LIMIT_CODES = new Set([4, 17, 32, 613, 80007, 130429, 131056]);
const TRANSIENT_CODES = new Set([1, 2, 131000, 131016]);
const AUTH_CODES = new Set([190, 102, 10]);

class WhatsAppApiError extends Error {
  constructor(message, { status = 0, code = null, subcode = null, type = null, fbtraceId = null, details = null, cause } = {}) {
    super(message, cause ? { cause } : undefined);
    this.name = 'WhatsAppApiError';
    this.status = status;
    this.code = code;
    this.subcode = subcode;
    this.type = type;
    this.fbtraceId = fbtraceId;
    this.details = details;
  }

  /** Worth retrying later: network failures, 5xx, rate limits, transient Meta errors. */
  get retryable() {
    if (this.status === 0) return true; // network error or timeout
    if (this.status === 429 || this.status >= 500) return true;
    return this.isRateLimit || TRANSIENT_CODES.has(this.code);
  }

  get isRateLimit() {
    return this.status === 429 || RATE_LIMIT_CODES.has(this.code);
  }

  /** Token is invalid, expired or lacks permission - the admin must fix credentials. */
  get isAuthError() {
    return this.status === 401 || AUTH_CODES.has(this.code);
  }

  static fromResponse(status, body) {
    const err = body && body.error ? body.error : {};
    return new WhatsAppApiError(
      err.error_user_msg || err.message || `WhatsApp API request failed with status ${status}`,
      {
        status,
        code: err.code ?? null,
        subcode: err.error_subcode ?? null,
        type: err.type ?? null,
        fbtraceId: err.fbtrace_id ?? null,
        details: err.error_data?.details ?? null,
      }
    );
  }
}

module.exports = WhatsAppApiError;
