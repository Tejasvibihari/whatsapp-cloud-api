const { WhatsAppApiError, buildMessageBody } = require('../../integrations/whatsapp');
const WhatsAppMessage = require('../whatsapp/whatsappMessage.model');
const Conversation = require('../conversations/conversation.model');
const { getClient } = require('../whatsapp/whatsapp.credentials');
const { own } = require('../accounts/scope');
const { errorFields } = require('../whatsapp/whatsapp.service');
const { toMessageDTO, toConversationDTO, lastMessageFields } = require('../conversations/conversation.presenter');
const { publish } = require('../../realtime/inboxEvents');
const { LIMITS } = require('./flow.nodes');

const clip = (s, n) => {
  const t = String(s ?? '').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};

/**
 * Sends bot messages for one customer and records them in the inbox exactly
 * like agent replies (source "bot"), so the team sees the whole conversation.
 */
function createSender({ scope, waId }) {
  let clientPromise = null;
  const client = () => (clientPromise ||= getClient(scope));

  async function send(spec, previewText) {
    const body = buildMessageBody(spec);
    const conversation = await Conversation.findOne({ ...own(scope), waId }).select('_id').lean();

    const log = await WhatsAppMessage.create({
      ...own(scope),
      direction: 'out',
      conversation: conversation?._id ?? null,
      source: 'bot',
      to: waId,
      type: body.type,
      body,
      text: String(previewText || '').slice(0, 4096),
      status: 'queued',
    });

    try {
      const result = await (await client()).send(waId, body);
      log.status = 'sent';
      log.waMessageId = result.messageId;
      log.sentAt = new Date();
    } catch (error) {
      log.status = 'failed';
      log.failedAt = new Date();
      log.error =
        error instanceof WhatsAppApiError
          ? errorFields(error)
          : { code: null, message: String(error.message).slice(0, 500), retryable: null };
      console.warn(`[flows] send to ${waId} failed: ${log.error.message}`);
    }
    log.attempts = 1;
    await log.save();

    if (conversation) {
      const updated = await Conversation.findByIdAndUpdate(
        conversation._id,
        { $set: lastMessageFields(log), $max: { lastMessageAt: log.createdAt } },
        { returnDocument: 'after' }
      );
      publish(scope, 'message', { conversation: toConversationDTO(updated), message: toMessageDTO(log) });
    }
    return log.status !== 'failed';
  }

  return {
    text(body) {
      const text = clip(body, 4096);
      if (!text) return Promise.resolve(true);
      return send({ type: 'text', body: text, previewUrl: true }, text);
    },

    /** Up to 3 reply buttons. options: [{ id, title }] */
    buttons({ text, header, footer, options }) {
      const interactive = {
        type: 'button',
        body: { text: clip(text, LIMITS.body) },
        action: {
          buttons: options.slice(0, LIMITS.buttons).map((o) => ({ type: 'reply', reply: { id: o.id, title: clip(o.title, LIMITS.buttonTitle) } })),
        },
      };
      if (header) interactive.header = { type: 'text', text: clip(header, LIMITS.header) };
      if (footer) interactive.footer = { text: clip(footer, LIMITS.footer) };
      const preview = `${interactive.body.text}\n${options.map((o) => `[${o.title}]`).join(' ')}`;
      return send({ type: 'interactive', interactive }, preview);
    },

    /** List message, up to 10 rows. options: [{ id, title, description? }] */
    list({ text, header, footer, buttonText, sectionTitle, options }) {
      const interactive = {
        type: 'list',
        body: { text: clip(text, LIMITS.body) },
        action: {
          button: clip(buttonText || 'Choose', LIMITS.listButton),
          sections: [
            {
              title: clip(sectionTitle || 'Options', 24),
              rows: options.slice(0, LIMITS.listRows).map((o) => ({
                id: o.id,
                title: clip(o.title, LIMITS.rowTitle),
                ...(o.description && { description: clip(o.description, LIMITS.rowDescription) }),
              })),
            },
          ],
        },
      };
      if (header) interactive.header = { type: 'text', text: clip(header, LIMITS.header) };
      if (footer) interactive.footer = { text: clip(footer, LIMITS.footer) };
      const preview = `${interactive.body.text}\n${options.map((o, i) => `${i + 1}. ${o.title}`).join('\n')}`;
      return send({ type: 'interactive', interactive }, preview);
    },
  };
}

module.exports = { createSender, clip };
