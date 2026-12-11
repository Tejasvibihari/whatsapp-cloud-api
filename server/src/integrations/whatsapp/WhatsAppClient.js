const env = require('../../config/env');
const ApiError = require('../../utils/ApiError');
const WhatsAppApiError = require('./WhatsAppApiError');
const { buildMessageBody } = require('./payloads');
const { normalizeRecipient } = require('./phone');

/**
 * Thin, reusable wrapper around the WhatsApp Cloud API for ONE phone number.
 * It knows nothing about MongoDB, queues or Express - give it credentials and
 * call it from anywhere (controllers, queue workers, flow/bot engines).
 *
 *   const client = new WhatsAppClient({ phoneNumberId, accessToken });
 *   await client.sendText('919876543210', 'Hello!');
 *   await client.sendTemplate('919876543210', 'order_update', 'en_US', components);
 *
 * Every send* method resolves to { messageId, waId, raw } and rejects with a
 * WhatsAppApiError (see .retryable / .isRateLimit / .isAuthError).
 */
class WhatsAppClient {
  #accessToken;

  constructor({
    phoneNumberId,
    accessToken,
    apiVersion = env.whatsapp.graphApiVersion,
    baseUrl = env.whatsapp.graphApiBaseUrl,
    timeoutMs = env.whatsapp.requestTimeoutMs,
    fetchImpl = globalThis.fetch,
  } = {}) {
    if (!phoneNumberId) throw new Error('WhatsAppClient: phoneNumberId is required');
    if (!accessToken) throw new Error('WhatsAppClient: accessToken is required');

    this.phoneNumberId = String(phoneNumberId);
    this.#accessToken = accessToken;
    this.apiVersion = apiVersion;
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.timeoutMs = timeoutMs;
    this.fetch = fetchImpl;
  }

  // Keep the token out of logs / JSON.stringify / console.log(client).
  toJSON() {
    return { phoneNumberId: this.phoneNumberId, apiVersion: this.apiVersion };
  }

  async #request(method, path, body) {
    const url = `${this.baseUrl}/${this.apiVersion}/${path}`;

    let response;
    try {
      response = await this.fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${this.#accessToken}`,
          'Content-Type': 'application/json',
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError';
      throw new WhatsAppApiError(
        timedOut ? 'WhatsApp API request timed out' : `WhatsApp API is unreachable: ${error.message}`,
        { status: 0, cause: error }
      );
    }

    let data = null;
    try {
      data = await response.json();
    } catch {
      // Non-JSON body (e.g. gateway error page) - handled below.
    }

    if (!response.ok) throw WhatsAppApiError.fromResponse(response.status, data);
    return data;
  }

  /**
   * Low-level send. `message` is the output of buildMessageBody().
   * Use this from the queue worker, where the body was stored earlier.
   */
  async send(to, message, { replyTo } = {}) {
    const recipient = normalizeRecipient(to);
    if (!recipient) throw new ApiError(400, `Invalid WhatsApp number: ${to}`);

    const data = await this.#request('POST', `${this.phoneNumberId}/messages`, {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: recipient,
      ...message,
      ...(replyTo && { context: { message_id: replyTo } }),
    });

    return {
      messageId: data?.messages?.[0]?.id ?? null,
      waId: data?.contacts?.[0]?.wa_id ?? null,
      raw: data,
    };
  }

  /** Friendly-spec send, e.g. sendMessage(to, { type: 'text', body: 'Hi' }). */
  sendMessage(to, spec, options) {
    return this.send(to, buildMessageBody(spec), options);
  }

  sendText(to, body, { previewUrl = false, replyTo } = {}) {
    return this.sendMessage(to, { type: 'text', body, previewUrl }, { replyTo });
  }

  sendTemplate(to, name, language = 'en_US', components = [], { replyTo } = {}) {
    return this.sendMessage(to, { type: 'template', name, language, components }, { replyTo });
  }

  /** type: image | video | audio | document | sticker. media: { link | mediaId, caption?, filename? } */
  sendMedia(to, type, media, { replyTo } = {}) {
    return this.sendMessage(to, { type, ...media }, { replyTo });
  }

  sendInteractive(to, interactive, { replyTo } = {}) {
    return this.sendMessage(to, { type: 'interactive', interactive }, { replyTo });
  }

  async markAsRead(messageId) {
    return this.#request('POST', `${this.phoneNumberId}/messages`, {
      messaging_product: 'whatsapp',
      status: 'read',
      message_id: messageId,
    });
  }

  /** Message templates of a WhatsApp Business Account (needs the WABA id, not the phone number id). */
  async listTemplates(wabaId, { limit = 200 } = {}) {
    const base = 'name,language,status,category,components';
    const get = (fields) =>
      this.#request('GET', `${encodeURIComponent(wabaId)}/message_templates?fields=${fields}&limit=${limit}`);
    let data;
    try {
      data = await get(`id,${base},rejected_reason`);
    } catch (error) {
      // Older API versions may not know the extra fields: fall back to the basics.
      if (!(error instanceof WhatsAppApiError) || error.code !== 100) throw error;
      data = await get(base);
    }
    return data?.data ?? [];
  }

  /**
   * Downloads an inbound media file. Meta gives a short-lived URL per media id,
   * and that URL itself needs the access token.
   * Resolves to the fetch Response (stream its body) plus the media metadata.
   */
  async downloadMedia(mediaId) {
    const info = await this.#request('GET', encodeURIComponent(mediaId));
    if (!info?.url) throw new WhatsAppApiError('WhatsApp did not return a download URL for this media', { status: 404 });

    let response;
    try {
      response = await this.fetch(info.url, {
        headers: { Authorization: `Bearer ${this.#accessToken}` },
        signal: AbortSignal.timeout(Math.max(this.timeoutMs, 60000)),
      });
    } catch (error) {
      throw new WhatsAppApiError(`Media download failed: ${error.message}`, { status: 0, cause: error });
    }
    if (!response.ok) {
      throw new WhatsAppApiError(`Media download failed with status ${response.status}`, { status: response.status });
    }
    return { response, mimeType: info.mime_type || response.headers.get('content-type'), size: info.file_size ?? null };
  }

  /** GET with a field list, falling back to `basic` when this API version rejects a field (error 100). */
  async #getWithFallback(path, fields, basic) {
    const sep = path.includes('?') ? '&' : '?';
    try {
      return await this.#request('GET', `${path}${sep}fields=${fields}`);
    } catch (error) {
      if (!(error instanceof WhatsAppApiError) || error.code !== 100 || !basic) throw error;
      return this.#request('GET', `${path}${sep}fields=${basic}`);
    }
  }

  /** The WhatsApp Business Account: name, review / verification status. */
  async getBusinessAccount(wabaId) {
    return this.#getWithFallback(
      encodeURIComponent(wabaId),
      'id,name,account_review_status,business_verification_status,currency,timezone_id',
      'id,name'
    );
  }

  /** Every phone number on the account, with health and sending limits. */
  async listPhoneNumbers(wabaId) {
    const data = await this.#getWithFallback(
      `${encodeURIComponent(wabaId)}/phone_numbers`,
      'id,display_phone_number,verified_name,quality_rating,code_verification_status,name_status,status,messaging_limit_tier,throughput,platform_type',
      'id,display_phone_number,verified_name,quality_rating'
    );
    return data?.data ?? [];
  }

  /** Apps subscribed to this account's webhooks. Empty = no webhook events are delivered. */
  async listSubscribedApps(wabaId) {
    const data = await this.#request('GET', `${encodeURIComponent(wabaId)}/subscribed_apps`);
    return data?.data ?? [];
  }

  /** Subscribes the app that owns this token to the account's webhooks. */
  async subscribeApp(wabaId) {
    return this.#request('POST', `${encodeURIComponent(wabaId)}/subscribed_apps`);
  }

  /** Cheap credential check: also returns the display number and quality rating. */
  async getPhoneNumberInfo() {
    return this.#request(
      'GET',
      `${this.phoneNumberId}?fields=display_phone_number,verified_name,quality_rating,code_verification_status,name_status`
    );
  }
}

module.exports = WhatsAppClient;
