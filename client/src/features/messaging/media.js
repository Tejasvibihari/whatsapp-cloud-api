/**
 * What WhatsApp accepts per media message type. Mirrors server/src/integrations/whatsapp/media.js
 * so a file is refused before it is uploaded.
 */
const MB = 1024 * 1024;

export const MEDIA_KINDS = {
  image: { mimes: ['image/jpeg', 'image/png'], maxBytes: 5 * MB, label: 'Photo' },
  video: { mimes: ['video/mp4', 'video/3gpp'], maxBytes: 16 * MB, label: 'Video' },
  audio: { mimes: ['audio/aac', 'audio/amr', 'audio/mpeg', 'audio/mp4', 'audio/ogg'], maxBytes: 16 * MB, label: 'Audio' },
  document: { mimes: null, maxBytes: 100 * MB, label: 'Document' },
};

export const ACCEPT = {
  media: 'image/jpeg,image/png,video/mp4,video/3gpp',
  audio: 'audio/aac,audio/amr,audio/mpeg,audio/mp4,audio/ogg,audio/x-m4a,.mp3,.m4a,.aac,.amr,.ogg,.opus',
  document: '*/*',
};

const ALIASES = { 'image/jpg': 'image/jpeg', 'audio/x-m4a': 'audio/mp4', 'audio/m4a': 'audio/mp4', 'audio/mp3': 'audio/mpeg', 'audio/opus': 'audio/ogg' };

export const mimeOf = (file) => {
  const t = (file.type || '').split(';')[0].toLowerCase();
  return ALIASES[t] || t;
};

/** Message type a file goes out as. Unsupported images/videos (gif, webp, mov…) go as documents. */
export function kindForFile(file, { asDocument = false } = {}) {
  if (asDocument) return 'document';
  const mime = mimeOf(file);
  for (const kind of ['image', 'video', 'audio']) {
    if (MEDIA_KINDS[kind].mimes.includes(mime)) return kind;
  }
  return 'document';
}

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < MB) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / MB).toFixed(bytes < 10 * MB ? 1 : 0)} MB`;
}

/** Why WhatsApp would refuse this file as `kind`, or null. */
export function fileProblem(file, kind) {
  const rules = MEDIA_KINDS[kind];
  if (!file.size) return 'This file is empty.';
  if (rules.mimes && !rules.mimes.includes(mimeOf(file))) return `${rules.label}s must be ${rules.mimes.map((m) => m.split('/')[1].toUpperCase()).join(', ')}.`;
  if (file.size > rules.maxBytes) return `${rules.label}s can be at most ${formatBytes(rules.maxBytes)} (this one is ${formatBytes(file.size)}).`;
  return null;
}

export const fileExtension = (name = '') => (name.includes('.') ? name.split('.').pop().toUpperCase().slice(0, 5) : 'FILE');

export const mapsUrl = ({ latitude, longitude }) => `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;

/** OpenStreetMap embed centred on a point (no API key needed). */
export function osmEmbedUrl({ latitude, longitude }, span = 0.006) {
  const bbox = [longitude - span, latitude - span / 2, longitude + span, latitude + span / 2].join(',');
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${latitude},${longitude}`;
}

let seq = 0;

/** Wraps picked files: message type, local preview URL and any reason WhatsApp would refuse it. */
export function toAttachments(files, { asDocument = false } = {}) {
  return files.map((file) => {
    const kind = kindForFile(file, { asDocument });
    return {
      key: `att-${++seq}`,
      file,
      kind,
      url: kind === 'image' || kind === 'video' || kind === 'audio' ? URL.createObjectURL(file) : null,
      caption: '',
      problem: fileProblem(file, kind),
    };
  });
}

export const releaseAttachments = (items) => items.forEach((a) => a.url && URL.revokeObjectURL(a.url));
