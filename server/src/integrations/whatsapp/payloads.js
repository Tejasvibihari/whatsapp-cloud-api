const ApiError = require('../../utils/ApiError');

const MEDIA_TYPES = ['image', 'video', 'audio', 'document', 'sticker'];
const MESSAGE_TYPES = ['text', 'template', 'interactive', 'reaction', ...MEDIA_TYPES];

const MAX_TEXT_LENGTH = 4096;
const MAX_CAPTION_LENGTH = 1024;

function fail(message) {
  throw new ApiError(400, message);
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function buildText(spec) {
  if (typeof spec.body !== 'string' || !spec.body.trim()) fail('text message requires a non-empty "body"');
  if (spec.body.length > MAX_TEXT_LENGTH) fail(`text "body" cannot exceed ${MAX_TEXT_LENGTH} characters`);
  return {
    type: 'text',
    text: { body: spec.body, preview_url: Boolean(spec.previewUrl) },
  };
}

function buildTemplate(spec) {
  if (typeof spec.name !== 'string' || !/^[a-z0-9_]{1,512}$/.test(spec.name)) {
    fail('template message requires "name" (lowercase letters, numbers and underscores)');
  }
  const language = spec.language || 'en_US';
  if (typeof language !== 'string' || !/^[a-z]{2,3}(_[A-Za-z]{2,4})?$/.test(language)) {
    fail('template "language" must be a code such as en_US or hi');
  }
  if (spec.components !== undefined && !Array.isArray(spec.components)) {
    fail('template "components" must be an array');
  }
  return {
    type: 'template',
    template: {
      name: spec.name,
      language: { code: language },
      ...(spec.components && spec.components.length > 0 && { components: spec.components }),
    },
  };
}

function buildMedia(spec) {
  const type = spec.type;
  const hasId = typeof spec.mediaId === 'string' && spec.mediaId.trim();
  const hasLink = typeof spec.link === 'string' && /^https:\/\//i.test(spec.link);

  if (!hasId && !hasLink) fail(`${type} message requires "mediaId" or an https "link"`);
  if (hasId && spec.link) fail(`${type} message accepts either "mediaId" or "link", not both`);

  const media = hasId ? { id: spec.mediaId.trim() } : { link: spec.link };

  if (spec.caption !== undefined) {
    if (type === 'audio' || type === 'sticker') fail(`${type} messages do not support a caption`);
    if (typeof spec.caption !== 'string' || spec.caption.length > MAX_CAPTION_LENGTH) {
      fail(`"caption" must be a string up to ${MAX_CAPTION_LENGTH} characters`);
    }
    media.caption = spec.caption;
  }
  if (spec.filename !== undefined) {
    if (type !== 'document') fail('"filename" is only supported for document messages');
    media.filename = String(spec.filename);
  }

  return { type, [type]: media };
}

function buildInteractive(spec) {
  if (!isPlainObject(spec.interactive) || typeof spec.interactive.type !== 'string') {
    fail('interactive message requires an "interactive" object with a "type"');
  }
  return { type: 'interactive', interactive: spec.interactive };
}

function buildReaction(spec) {
  if (typeof spec.messageId !== 'string' || !spec.messageId) fail('reaction requires "messageId"');
  if (typeof spec.emoji !== 'string') fail('reaction requires "emoji" (use an empty string to remove)');
  return { type: 'reaction', reaction: { message_id: spec.messageId, emoji: spec.emoji } };
}

/**
 * Turns a friendly message spec into the message part of a Cloud API payload
 * (everything except messaging_product / to, which the client adds).
 *
 *   { type: 'text', body: 'Hi', previewUrl: false }
 *   { type: 'template', name: 'order_update', language: 'en_US', components: [...] }
 *   { type: 'image', link: 'https://...', caption: '...' }      (or mediaId)
 *   { type: 'interactive', interactive: { type: 'button', ... } }
 *   { type: 'reaction', messageId: 'wamid...', emoji: '👍' }
 *
 * Throws ApiError(400) when the spec is invalid.
 */
function buildMessageBody(spec) {
  if (!isPlainObject(spec)) fail('message must be an object');
  if (!MESSAGE_TYPES.includes(spec.type)) {
    fail(`message "type" must be one of: ${MESSAGE_TYPES.join(', ')}`);
  }

  switch (spec.type) {
    case 'text':
      return buildText(spec);
    case 'template':
      return buildTemplate(spec);
    case 'interactive':
      return buildInteractive(spec);
    case 'reaction':
      return buildReaction(spec);
    default:
      return buildMedia(spec);
  }
}

module.exports = { buildMessageBody, MESSAGE_TYPES };
