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

  #url(path) {
    return `${this.baseUrl}/${this.apiVersion}/${path}`;
  }

  #request(method, path, body) {
    return this.#call(this.#url(path), {
      method,
      headers: {
        Authorization: `Bearer ${this.#accessToken}`,
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  /** fetch + JSON parse + Graph error mapping. */
  async #call(url, init, timeoutMs = this.timeoutMs) {
    let response;
    try {
      response = await this.fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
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

  /** Creates a new message template on the WhatsApp Business Account (submits to Meta for review). */
  async createTemplate(wabaId, payload) {
    return this.#request(
      'POST',
      `${encodeURIComponent(wabaId)}/message_templates`,
      payload
    );
  }

  /**
   * Uploads a file to this phone number's media store (kept by Meta for 30 days).
   * Resolves to { id } - use it as `mediaId` in an image / video / audio / document message.
   */
  async uploadMedia({ buffer, mimeType, filename = 'file' }) {
    const form = new FormData();
    form.append('messaging_product', 'whatsapp');
    form.append('type', mimeType);
    form.append('file', new Blob([buffer], { type: mimeType }), filename);

    const data = await this.#call(
      this.#url(`${this.phoneNumberId}/media`),
      { method: 'POST', headers: { Authorization: `Bearer ${this.#accessToken}` }, body: form },
      Math.max(this.timeoutMs, 120000)
    );
    if (!data?.id) throw new WhatsAppApiError('WhatsApp did not return a media id for the upload', { status: 502 });
    return { id: String(data.id) };
  }

  /** The Meta app that issued this access token. */
  async getAppId() {
    const data = await this.#request('GET', 'app?fields=id');
    return data?.id ? String(data.id) : null;
  }

  /**
   * Uploads a template header sample with the Resumable Upload API and
   * resolves to the handle Meta expects in `example.header_handle`.
   * Needs the app id: pass it, or it is looked up from the token.
   */
  async uploadTemplateMedia({ buffer, mimeType, filename = 'file', appId }) {
    const app = appId || (await this.getAppId());
    if (!app) throw new WhatsAppApiError('Could not find the Meta app for this access token', { status: 400 });

    const query = new URLSearchParams({ file_name: filename, file_length: String(buffer.length), file_type: mimeType });
    const session = await this.#request('POST', `${encodeURIComponent(app)}/uploads?${query}`);
    if (!session?.id) throw new WhatsAppApiError('Meta did not start an upload session', { status: 502 });

    // The session id looks like "upload:XXXX?sig=YYYY" and is used as-is in the path.
    const data = await this.#call(
      this.#url(session.id),
      {
        method: 'POST',
        headers: { Authorization: `OAuth ${this.#accessToken}`, file_offset: '0' },
        body: buffer,
      },
      Math.max(this.timeoutMs, 120000)
    );
    if (!data?.h) throw new WhatsAppApiError('Meta did not return a file handle for the upload', { status: 502 });
    return data.h;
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
