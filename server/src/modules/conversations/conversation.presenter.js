/**
 * Shapes sent to the dashboard. The REST API and the live event stream both use
 * these, so the inbox never has to deal with two formats.
 */

const WINDOW_MS = 24 * 60 * 60 * 1000;

// Inbound quick-reply taps come in as "button" (template buttons) or "interactive".
const DISPLAY_TYPES = { button: 'button_reply', interactive: 'button_reply' };

function errorText(error) {
  if (!error?.message) return null;
  return error.code ? `${error.message} (${error.code})` : error.message;
}

function toMessageDTO(doc) {
  const m = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const inbound = m.direction === 'in';
  return {
    id: String(m._id),
    direction: inbound ? 'in' : 'out',
    type: DISPLAY_TYPES[m.type] || m.type,
    body: m.text || '',
    at: ((inbound ? m.receivedAt : null) || m.createdAt)?.toISOString?.() ?? m.createdAt,
    status: m.status,
    source: m.source,
    error: m.status === 'failed' ? errorText(m.error) : null,
    templateName: m.type === 'template' ? m.body?.template?.name ?? null : null,
    media: m.media?.id
      ? { id: m.media.id, mimeType: m.media.mimeType, filename: m.media.filename, caption: m.media.caption }
      : null,
    location: locationOf(m),
    contacts: contactsOf(m),
    replyTo: m.replyTo || null,
    clientRef: m.clientRef || null,
  };
}

// Outbound bodies (Cloud API payload) and inbound bodies (webhook message) share these shapes.
function locationOf(m) {
  const l = m.type === 'location' ? m.body?.location : null;
  if (!l || !Number.isFinite(Number(l.latitude)) || !Number.isFinite(Number(l.longitude))) return null;
  return { latitude: Number(l.latitude), longitude: Number(l.longitude), name: l.name || null, address: l.address || null };
}

function contactsOf(m) {
  const list = m.type === 'contacts' && Array.isArray(m.body?.contacts) ? m.body.contacts : null;
  if (!list) return null;
  return list.map((c) => ({
    name: c.name?.formatted_name || [c.name?.first_name, c.name?.last_name].filter(Boolean).join(' ') || 'Contact',
    phones: (c.phones || []).map((p) => p.phone || p.wa_id).filter(Boolean),
  }));
}

function windowExpiresAt(lastInboundAt) {
  return lastInboundAt ? new Date(new Date(lastInboundAt).getTime() + WINDOW_MS).toISOString() : null;
}

function toConversationDTO(doc) {
  const c = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const phone = `+${c.waId}`;
  return {
    id: String(c._id),
    waId: c.waId,
    name: c.name || phone,
    phone,
    unread: c.unreadCount || 0,
    assignee: null,
    lastMessage: c.lastMessage?.id
      ? {
          id: String(c.lastMessage.id),
          direction: c.lastMessage.direction,
          type: DISPLAY_TYPES[c.lastMessage.type] || c.lastMessage.type,
          body: c.lastMessage.text || '',
          status: c.lastMessage.status,
        }
      : null,
    lastMessageAt: c.lastMessageAt ? new Date(c.lastMessageAt).toISOString() : null,
    lastInboundAt: c.lastInboundAt ? new Date(c.lastInboundAt).toISOString() : null,
    windowExpiresAt: windowExpiresAt(c.lastInboundAt),
    botPaused: Boolean(c.botPausedUntil && new Date(c.botPausedUntil).getTime() > Date.now()),
    botPausedUntil: c.botPausedUntil ? new Date(c.botPausedUntil).toISOString() : null,
    handoff: c.handoff?.at ? { team: c.handoff.team, flowName: c.handoff.flowName, at: new Date(c.handoff.at).toISOString() } : null,
    createdAt: c.createdAt,
  };
}

/** Fields of Conversation.lastMessage for a stored message. */
function lastMessageFields(message) {
  return {
    'lastMessage.id': message._id,
    'lastMessage.direction': message.direction,
    'lastMessage.type': message.type,
    'lastMessage.text': (message.text || '').slice(0, 300),
    'lastMessage.status': message.status,
  };
}

module.exports = { WINDOW_MS, toMessageDTO, toConversationDTO, lastMessageFields };
