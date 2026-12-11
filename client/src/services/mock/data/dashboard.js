import { dayAt } from './time';

// 14 days of outbound volume. Weekend dips, a broadcast spike 2 days ago.
const delivered = [1180, 1242, 1096, 812, 768, 1310, 1288, 1354, 1205, 1012, 846, 1402, 3390, 1460];
const read = [802, 851, 760, 571, 540, 905, 893, 948, 839, 702, 590, 1001, 2350, 1012];
const failed = [22, 31, 18, 12, 14, 26, 21, 29, 24, 17, 11, 30, 66, 33];

export const dailyVolume = delivered.map((d, i) => ({
  date: dayAt(13 - i, 0),
  delivered: d,
  read: read[i],
  failed: failed[i],
  sent: d + failed[i],
}));

const sum = (arr, key) => arr.reduce((s, r) => s + r[key], 0);
const current = dailyVolume.slice(7);
const previous = dailyVolume.slice(0, 7);

export const summary = {
  periodLabel: 'Last 7 days',
  compareLabel: 'vs previous 7 days',
  current: { sent: sum(current, 'sent'), delivered: sum(current, 'delivered'), read: sum(current, 'read'), failed: sum(current, 'failed') },
  previous: { sent: sum(previous, 'sent'), delivered: sum(previous, 'delivered'), read: sum(previous, 'read'), failed: sum(previous, 'failed') },
};

export const failureReasons = [
  { code: 131026, label: 'Recipient not on WhatsApp', count: 112 },
  { code: 131047, label: '24-hour window expired', count: 41 },
  { code: 131049, label: 'Meta marketing limit for user', count: 33 },
  { code: 130472, label: 'Number in experiment group', count: 15 },
  { code: 131000, label: 'Other', count: 9 },
];
