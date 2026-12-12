const KEY = 'relay.flow.clipboard';
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

/**
 * "Copy" on a flow remembers it here; after switching WhatsApp account the
 * flows page offers to paste it. Kept per browser for a day.
 */
export const flowClipboard = {
  /** → { flowId, name, accountId, accountName, at } | null */
  read() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || 'null');
      return v && Date.now() - v.at < MAX_AGE_MS ? v : null;
    } catch {
      return null;
    }
  },
  write({ flowId, name, accountId, accountName }) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ flowId, name, accountId, accountName, at: Date.now() }));
    } catch {
      // Storage full or blocked: nothing to remember.
    }
  },
  clear() {
    try {
      localStorage.removeItem(KEY);
    } catch {
      // ignore
    }
  },
};
