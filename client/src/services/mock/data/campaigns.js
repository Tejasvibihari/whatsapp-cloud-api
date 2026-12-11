import { ago, ahead } from './time';

export const campaigns = [
  {
    id: 'cmp_1', name: 'Year-end sale, launch day', templateId: 'tpl_5', templateName: 'year_end_sale_2026',
    audience: ['repeat-buyer', 'vip'], recipients: 5210, status: 'scheduled', scheduledAt: ahead({ d: 2, h: 3 }),
    stats: null, createdBy: 'Arjun Mehta', createdAt: ago({ h: 6 }),
  },
  {
    id: 'cmp_2', name: 'Cart reminder, Mumbai', templateId: 'tpl_6', templateName: 'cart_reminder_hi',
    audience: ['cart-abandoned', 'mumbai'], recipients: 612, status: 'sending', scheduledAt: ago({ m: 18 }),
    stats: { sent: 431, delivered: 402, read: 118, failed: 6 }, createdBy: 'Farah Siddiqui', createdAt: ago({ d: 1 }),
  },
  {
    id: 'cmp_3', name: 'Mango pickle feedback', templateId: 'tpl_4', templateName: 'feedback_request',
    audience: ['repeat-buyer', 'bengaluru'], recipients: 2140, status: 'completed', scheduledAt: ago({ d: 2, h: 4 }),
    stats: { sent: 2140, delivered: 2092, read: 1507, failed: 48 }, createdBy: 'Arjun Mehta', createdAt: ago({ d: 3 }),
  },
  {
    id: 'cmp_4', name: 'Pending payments, week 49', templateId: 'tpl_2', templateName: 'payment_reminder',
    audience: ['subscriber'], recipients: 318, status: 'completed', scheduledAt: ago({ d: 4 }),
    stats: { sent: 318, delivered: 315, read: 279, failed: 3 }, createdBy: 'Meera Iyer', createdAt: ago({ d: 4, h: 2 }),
  },
  {
    id: 'cmp_5', name: 'Gongura restock', templateId: 'tpl_7', templateName: 'restock_alert',
    audience: ['bengaluru'], recipients: 2618, status: 'failed', scheduledAt: ago({ d: 5 }),
    stats: { sent: 0, delivered: 0, read: 0, failed: 2618 }, createdBy: 'Kunal Bose', createdAt: ago({ d: 5, h: 1 }),
    failureReason: 'Template restock_alert was rejected by Meta before sending started.',
  },
  {
    id: 'cmp_6', name: 'Weather delay notice, Delhi NCR', templateId: 'tpl_8', templateName: 'delivery_delayed',
    audience: ['delhi-ncr'], recipients: 287, status: 'completed', scheduledAt: ago({ d: 8 }),
    stats: { sent: 287, delivered: 284, read: 251, failed: 3 }, createdBy: 'Farah Siddiqui', createdAt: ago({ d: 8 }),
  },
  {
    id: 'cmp_7', name: 'Wholesale price list, January', templateId: 'tpl_4', templateName: 'feedback_request',
    audience: ['wholesale'], recipients: 214, status: 'draft', scheduledAt: null,
    stats: null, createdBy: 'Kunal Bose', createdAt: ago({ d: 1, h: 3 }),
  },
  {
    id: 'cmp_8', name: 'VIP early access', templateId: 'tpl_4', templateName: 'feedback_request',
    audience: ['vip'], recipients: 642, status: 'completed', scheduledAt: ago({ d: 12 }),
    stats: { sent: 642, delivered: 638, read: 590, failed: 4 }, createdBy: 'Meera Iyer', createdAt: ago({ d: 13 }),
  },
];
