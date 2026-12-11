import { ago } from './time';

/** Demo logins. Passwords live here only because this is a mock. */
export const DEMO_ACCOUNTS = [
  {
    id: 'usr_1',
    username: 'meera',
    email: 'meera.iyer@saanjhfoods.in',
    password: 'relay-super-26',
    name: 'Meera Iyer',
    role: 'super_admin',
  },
  {
    id: 'usr_2',
    username: 'arjun',
    email: 'arjun.mehta@saanjhfoods.in',
    password: 'relay-admin-26',
    name: 'Arjun Mehta',
    role: 'admin',
  },
];

export const users = [
  { id: 'usr_1', name: 'Meera Iyer', email: 'meera.iyer@saanjhfoods.in', role: 'super_admin', status: 'active', lastActiveAt: ago({ m: 2 }), createdAt: ago({ d: 412 }) },
  { id: 'usr_2', name: 'Arjun Mehta', email: 'arjun.mehta@saanjhfoods.in', role: 'admin', status: 'active', lastActiveAt: ago({ m: 38 }), createdAt: ago({ d: 301 }) },
  { id: 'usr_3', name: 'Farah Siddiqui', email: 'farah.s@saanjhfoods.in', role: 'admin', status: 'active', lastActiveAt: ago({ h: 3 }), createdAt: ago({ d: 188 }) },
  { id: 'usr_4', name: 'Kunal Bose', email: 'kunal.bose@saanjhfoods.in', role: 'admin', status: 'active', lastActiveAt: ago({ d: 1, h: 2 }), createdAt: ago({ d: 140 }) },
  { id: 'usr_5', name: 'Nisha Rao', email: 'nisha.rao@saanjhfoods.in', role: 'admin', status: 'invited', lastActiveAt: null, createdAt: ago({ d: 2 }) },
  { id: 'usr_6', name: 'Devansh Kapoor', email: 'devansh.k@saanjhfoods.in', role: 'admin', status: 'suspended', lastActiveAt: ago({ d: 46 }), createdAt: ago({ d: 260 }) },
];
