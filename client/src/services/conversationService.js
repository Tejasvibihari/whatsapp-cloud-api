import { mockRequest, newId } from './mock/request';
import { conversations, lastInboundAt, lastMessageAt } from './mock/data/conversations';

const WINDOW_MS = 24 * 60 * 60 * 1000;

const summarize = (c) => {
  const last = c.messages[c.messages.length - 1];
  const inbound = lastInboundAt(c);
  return {
    id: c.id,
    contactId: c.contactId,
    name: c.name,
    phone: c.phone,
    unread: c.unread,
    assignee: c.assignee,
    lastMessage: last,
    lastMessageAt: lastMessageAt(c),
    // WhatsApp only allows free-form replies within 24h of the customer's last message.
    windowExpiresAt: inbound ? new Date(new Date(inbound).getTime() + WINDOW_MS).toISOString() : null,
  };
};

/**
 * Real API:
 *   list:         GET  /conversations
 *   get:          GET  /conversations/:id
 *   sendText:     POST /conversations/:id/messages  { type: 'text', body }
 *   sendTemplate: POST /conversations/:id/messages  { type: 'template', templateId, variables }
 */
export const conversationService = {
  list() {
    return mockRequest('conversations', () =>
      conversations.map(summarize).sort((a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt)),
    );
  },

  get(id) {
    return mockRequest('conversations', () => {
      const c = conversations.find((x) => x.id === id);
      if (!c) throw new Error('Conversation not found.');
      c.unread = 0;
      return { ...summarize(c), messages: c.messages };
    });
  },

  sendText(id, body) {
    return mockRequest('conversations', () => {
      const c = conversations.find((x) => x.id === id);
      const message = { id: newId('m'), direction: 'out', type: 'text', body, at: new Date().toISOString(), status: 'sent' };
      c.messages.push(message);
      return message;
    }, { ms: 400 });
  },

  sendTemplate(id, { templateName, body }) {
    return mockRequest('conversations', () => {
      const c = conversations.find((x) => x.id === id);
      const message = { id: newId('m'), direction: 'out', type: 'template', templateName, body, at: new Date().toISOString(), status: 'sent' };
      c.messages.push(message);
      return message;
    }, { ms: 500 });
  },
};
