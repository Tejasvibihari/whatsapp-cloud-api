// Mock timestamps are relative to "now" so the data always looks current.
const MIN = 60 * 1000;

export const ago = ({ d = 0, h = 0, m = 0 } = {}) =>
  new Date(Date.now() - ((d * 24 + h) * 60 + m) * MIN).toISOString();

export const ahead = ({ d = 0, h = 0, m = 0 } = {}) =>
  new Date(Date.now() + ((d * 24 + h) * 60 + m) * MIN).toISOString();

/** Midnight-aligned date `daysBack` days ago, at hh:mm. */
export const dayAt = (daysBack, hh, mm = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - daysBack);
  d.setHours(hh, mm, 0, 0);
  return d.toISOString();
};
