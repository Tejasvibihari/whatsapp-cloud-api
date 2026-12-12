const ApiError = require('../../utils/ApiError');

const MB = 1024 * 1024;

/**
 * What the WhatsApp Cloud API accepts per media message type.
 * https://developers.facebook.com/docs/whatsapp/cloud-api/reference/media#supported-media-types
 * `mimes: null` means any type is accepted (documents).
 */
const MEDIA_RULES = {
  image: { mimes: ['image/jpeg', 'image/png'], maxBytes: 5 * MB, label: 'Photo' },
  video: { mimes: ['video/mp4', 'video/3gpp'], maxBytes: 16 * MB, label: 'Video' },
  audio: {
    mimes: ['audio/aac', 'audio/amr', 'audio/mpeg', 'audio/mp4', 'audio/ogg'],
    maxBytes: 16 * MB,
    label: 'Audio',
  },
  document: { mimes: null, maxBytes: 100 * MB, label: 'Document' },
};

/** Template header samples (uploaded with the Resumable Upload API). */
const TEMPLATE_HEADER_RULES = {
  IMAGE: { mimes: ['image/jpeg', 'image/png'], maxBytes: 5 * MB },
  VIDEO: { mimes: ['video/mp4'], maxBytes: 16 * MB },
  DOCUMENT: { mimes: ['application/pdf'], maxBytes: 100 * MB },
};

// Browsers report a few types under names Meta does not know.
const MIME_ALIASES = {
  'image/jpg': 'image/jpeg',
  'image/pjpeg': 'image/jpeg',
  'audio/x-m4a': 'audio/mp4',
  'audio/m4a': 'audio/mp4',
  'audio/mp3': 'audio/mpeg',
  'audio/x-aac': 'audio/aac',
  'audio/opus': 'audio/ogg',
};

function normalizeMime(mime) {
  const clean = String(mime || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  return MIME_ALIASES[clean] || clean || 'application/octet-stream';
}

const formatSize = (bytes) => `${Math.round(bytes / MB)} MB`;

function checkFile(rules, what, { buffer, mimeType }) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) throw new ApiError(400, 'The file is empty.');
  if (rules.mimes && !rules.mimes.includes(mimeType)) {
    throw new ApiError(400, `${what} must be one of: ${rules.mimes.join(', ')} (got ${mimeType}).`);
  }
  if (buffer.length > rules.maxBytes) {
    throw new ApiError(413, `${what} can be at most ${formatSize(rules.maxBytes)}.`);
  }
}

/** Throws ApiError when WhatsApp would refuse this file as a `kind` message. */
function assertMediaFile(kind, file) {
  const rules = MEDIA_RULES[kind];
  if (!rules) throw new ApiError(400, `"kind" must be one of: ${Object.keys(MEDIA_RULES).join(', ')}`);
  checkFile(rules, `${rules.label} files`, file);
}

/** Throws ApiError when Meta would refuse this file as a template header sample. */
function assertTemplateHeaderFile(format, file) {
  const rules = TEMPLATE_HEADER_RULES[format];
  if (!rules) throw new ApiError(400, 'Header format must be IMAGE, VIDEO or DOCUMENT.');
  checkFile(rules, `Header ${format.toLowerCase()} files`, file);
}

module.exports = {
  MEDIA_RULES,
  TEMPLATE_HEADER_RULES,
  normalizeMime,
  assertMediaFile,
  assertTemplateHeaderFile,
};
