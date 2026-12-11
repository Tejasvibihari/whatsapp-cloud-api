import { ago } from './time';

export const CONTACT_TAGS = ['repeat-buyer', 'subscriber', 'delhi-ncr', 'bengaluru', 'mumbai', 'wholesale', 'cart-abandoned', 'vip'];

const rows = [
  ['Priya Sharma', '+91 98110 42718', ['repeat-buyer', 'delhi-ncr', 'vip'], true, { m: 4 }],
  ['Rahul Verma', '+91 99300 18265', ['cart-abandoned', 'mumbai'], true, { m: 52 }],
  ['Ananya Krishnan', '+91 98450 77310', ['subscriber', 'bengaluru'], true, { h: 2 }],
  ['Vikram Singh', '+91 97170 55082', ['repeat-buyer', 'delhi-ncr'], true, { h: 5 }],
  ['Sneha Patil', '+91 98200 61947', ['subscriber', 'mumbai'], true, { h: 9 }],
  ['Karan Malhotra', '+91 98990 30416', ['wholesale', 'delhi-ncr'], true, { d: 1 }],
  ['Sunita Agarwal', '+91 94140 88213', ['cart-abandoned'], true, { d: 1, h: 6 }],
  ['Mohammed Rizwan', '+91 99860 12744', ['repeat-buyer', 'bengaluru'], true, { d: 2 }],
  ['Deepa Nair', '+91 94470 35629', ['subscriber', 'vip'], true, { d: 2, h: 4 }],
  ['Aditya Joshi', '+91 98220 47190', ['mumbai'], false, { d: 3 }],
  ['Kavya Reddy', '+91 99490 26381', ['repeat-buyer', 'bengaluru', 'subscriber'], true, { d: 3, h: 8 }],
  ['Harpreet Kaur', '+91 98140 69025', ['delhi-ncr', 'cart-abandoned'], true, { d: 4 }],
  ['Rohan Das', '+91 98310 54476', ['wholesale'], true, { d: 5 }],
  ['Ishita Banerjee', '+91 90070 21839', ['subscriber'], true, { d: 6 }],
  ['Manoj Pillai', '+91 94960 73318', ['repeat-buyer'], false, { d: 7 }],
  ['Neha Gupta', '+91 98100 92654', ['vip', 'delhi-ncr'], true, { d: 8 }],
  ['Sameer Kulkarni', '+91 97690 41827', ['mumbai', 'cart-abandoned'], true, { d: 9 }],
  ['Lakshmi Venkatesh', '+91 98410 16093', ['subscriber', 'repeat-buyer'], true, { d: 11 }],
  ['Arnav Chopra', '+91 99580 37742', ['delhi-ncr'], true, { d: 13 }],
  ['Pooja Mishra', '+91 94150 60281', ['cart-abandoned'], true, { d: 15 }],
  ['Siddharth Rao', '+91 99000 84519', ['bengaluru', 'wholesale'], true, { d: 18 }],
  ['Fatima Sheikh', '+91 98670 25904', ['mumbai', 'subscriber'], true, { d: 21 }],
  ['Gaurav Saxena', '+91 98390 71136', [], false, { d: 26 }],
  ['Meenakshi Sundaram', '+91 94440 58027', ['repeat-buyer', 'vip'], true, { d: 30 }],
];

export const contacts = rows.map(([name, phone, tags, optedIn, last], i) => ({
  id: `ct_${i + 1}`,
  name,
  phone,
  tags,
  optedIn,
  lastMessageAt: ago(last),
  createdAt: ago({ d: 40 + i * 9 }),
}));

/** Audience sizes per tag across the full contact base (the table above is a sample). */
export const TAG_AUDIENCE = {
  'repeat-buyer': 4812,
  subscriber: 2296,
  'delhi-ncr': 3940,
  bengaluru: 2618,
  mumbai: 3105,
  wholesale: 214,
  'cart-abandoned': 1387,
  vip: 642,
};
export const TOTAL_OPTED_IN = 12480;
