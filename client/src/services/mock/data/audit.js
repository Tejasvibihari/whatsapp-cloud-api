import { ago } from './time';

const row = (id, at, actor, action, target, ip) => ({ id: `al_${id}`, at: ago(at), actor, action, target, ip });

export const AUDIT_ACTIONS = {
  'auth.login': 'Signed in',
  'campaign.create': 'Created campaign',
  'campaign.schedule': 'Scheduled campaign',
  'campaign.cancel': 'Cancelled campaign',
  'flow.update': 'Edited flow',
  'flow.pause': 'Paused flow',
  'template.submit': 'Submitted template',
  'contact.delete': 'Deleted contact',
  'user.invite': 'Invited user',
  'user.suspend': 'Suspended user',
  'credentials.rotate': 'Rotated access token',
  'webhook.update': 'Changed webhook fields',
};

export const auditLogs = [
  row(1, { m: 2 }, 'Meera Iyer', 'auth.login', 'Web console', '103.48.196.21'),
  row(2, { m: 38 }, 'Arjun Mehta', 'auth.login', 'Web console', '49.36.112.8'),
  row(3, { h: 5 }, 'Arjun Mehta', 'template.submit', 'year_end_sale_2026', '49.36.112.8'),
  row(4, { h: 6 }, 'Arjun Mehta', 'campaign.schedule', 'Year-end sale, launch day', '49.36.112.8'),
  row(5, { h: 20 }, 'Arjun Mehta', 'flow.update', 'Subscriber welcome', '49.36.112.8'),
  row(6, { d: 1 }, 'Farah Siddiqui', 'campaign.create', 'Cart reminder, Mumbai', '157.32.88.140'),
  row(7, { d: 1, h: 1 }, 'Farah Siddiqui', 'template.submit', 'cart_reminder_hi', '157.32.88.140'),
  row(8, { d: 2 }, 'Meera Iyer', 'user.invite', 'nisha.rao@saanjhfoods.in', '103.48.196.21'),
  row(9, { d: 2, h: 2 }, 'Meera Iyer', 'flow.pause', 'Payment reminder', '103.48.196.21'),
  row(10, { d: 3 }, 'Kunal Bose', 'contact.delete', '+91 98765 01234', '182.69.40.17'),
  row(11, { d: 5 }, 'Kunal Bose', 'campaign.create', 'Gongura restock', '182.69.40.17'),
  row(12, { d: 9 }, 'Farah Siddiqui', 'flow.update', 'Abandoned cart recovery', '157.32.88.140'),
  row(13, { d: 13 }, 'Meera Iyer', 'credentials.rotate', 'System user token', '103.48.196.21'),
  row(14, { d: 13, h: 1 }, 'Meera Iyer', 'webhook.update', 'phone_number_quality_update off', '103.48.196.21'),
  row(15, { d: 15 }, 'Kunal Bose', 'flow.update', 'Wholesale enquiry routing', '182.69.40.17'),
  row(16, { d: 46 }, 'Meera Iyer', 'user.suspend', 'devansh.k@saanjhfoods.in', '103.48.196.21'),
];
