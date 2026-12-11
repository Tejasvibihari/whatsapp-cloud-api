import { ago } from './time';

const msg = (id, direction, body, at, extra = {}) => ({ id, direction, body, at: ago(at), type: 'text', ...extra });

export const conversations = [
  {
    id: 'cv_1', contactId: 'ct_1', name: 'Priya Sharma', phone: '+91 98110 42718', unread: 2, assignee: 'Arjun Mehta',
    messages: [
      msg('m1', 'out', 'Hi Priya, your order #SF-20418 has shipped with Delhivery. Track it here: sjh.in/t/20418', { h: 26 }, { type: 'template', templateName: 'order_shipped', status: 'read' }),
      msg('m2', 'in', 'Thanks! Any chance it reaches before Saturday? It’s for my mother’s birthday', { m: 14 }),
      msg('m3', 'in', 'Also can I add one more jar of the lemon pickle to the same box?', { m: 4 }),
    ],
  },
  {
    id: 'cv_2', contactId: 'ct_2', name: 'Rahul Verma', phone: '+91 99300 18265', unread: 0, assignee: 'Farah Siddiqui',
    messages: [
      msg('m1', 'in', 'Hi, I left a few things in my cart yesterday. Is the garlic podi back in stock?', { h: 3 }),
      msg('m2', 'out', 'Hi Rahul, yes, garlic podi is back since this morning. Your cart is saved, you can check out from the same link.', { h: 2, m: 51 }, { status: 'read' }),
      msg('m3', 'in', 'Great, ordering now', { h: 1, m: 10 }),
      msg('m4', 'out', 'Got it. You’ll get a confirmation here as soon as payment goes through.', { m: 52 }, { status: 'delivered' }),
    ],
  },
  {
    id: 'cv_3', contactId: 'ct_3', name: 'Ananya Krishnan', phone: '+91 98450 77310', unread: 1, assignee: null,
    messages: [
      msg('m1', 'out', 'Hi Ananya, how was your mango pickle? Rate it in one tap, it helps our kitchen get better.', { d: 2, h: 4 }, { type: 'template', templateName: 'feedback_request', status: 'read' }),
      msg('m2', 'in', 'Loved it', { h: 2 }, { type: 'button_reply' }),
    ],
  },
  {
    id: 'cv_4', contactId: 'ct_6', name: 'Karan Malhotra', phone: '+91 98990 30416', unread: 0, assignee: 'Kunal Bose',
    messages: [
      msg('m1', 'in', 'Need 40 jars of mixed veg pickle for a corporate order. Can you share wholesale pricing?', { d: 1, h: 9 }),
      msg('m2', 'out', 'Hi Karan, wholesale starts at 24 jars. For 40 the price is ₹168 per jar including GST. Sending the full price list now.', { d: 1, h: 8 }, { status: 'read' }),
      msg('m3', 'out', 'Could you confirm the delivery address and GSTIN?', { d: 1, h: 8 }, { status: 'failed', error: 'Message undeliverable (131026)' }),
    ],
  },
  {
    id: 'cv_5', contactId: 'ct_5', name: 'Sneha Patil', phone: '+91 98200 61947', unread: 0, assignee: 'Arjun Mehta',
    messages: [
      msg('m1', 'out', 'Hi Sneha, order #SF-20377 is delayed by a day because of weather on the route. New delivery date: 13 Dec.', { d: 2 }, { type: 'template', templateName: 'delivery_delayed', status: 'read' }),
      msg('m2', 'in', 'Okay, no problem. Please make sure it’s packed well this time, the last jar leaked a little', { d: 1, h: 20 }),
      msg('m3', 'out', 'Sorry about that. We’ve added an extra seal and bubble wrap to this one.', { d: 1, h: 19 }, { status: 'read' }),
    ],
  },
  {
    id: 'cv_6', contactId: 'ct_9', name: 'Deepa Nair', phone: '+91 94470 35629', unread: 0, assignee: null,
    messages: [
      msg('m1', 'in', 'Is the December subscription box vegetarian only?', { d: 3 }),
      msg('m2', 'out', 'Yes, every item in the December box is vegetarian and has no onion or garlic.', { d: 3 }, { status: 'read' }),
    ],
  },
];

export const lastMessageAt = (c) => c.messages[c.messages.length - 1]?.at;
export const lastInboundAt = (c) => [...c.messages].reverse().find((m) => m.direction === 'in')?.at ?? null;
