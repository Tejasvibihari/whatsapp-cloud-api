/**
 * Live inbox updates over Server-Sent Events.
 *
 * Each logged-in admin tab opens GET /api/v1/admin/conversations/stream and
 * keeps it open. Whenever a message arrives or changes status we push an event
 * to every open tab of that admin that is looking at the same WhatsApp account.
 *
 * Connections live in this process's memory. That is fine for one API
 * process. If you run several API instances behind a load balancer, bridge
 * publish() through Redis pub/sub so every instance receives every event.
 */

const { scopeKey } = require('../modules/accounts/scope');

const HEARTBEAT_MS = 25000;

/** scope key (admin:account) -> Set of open responses */
const subscribers = new Map();

function write(res, event, data) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function subscribe(scope, req, res) {
  const key = scopeKey(scope);

  res.status(200).set({
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    // Stop nginx and similar proxies from buffering the stream.
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  // Ask the browser to reconnect after 3s if the connection drops.
  res.write('retry: 3000\n\n');
  write(res, 'ready', { at: new Date().toISOString() });

  if (!subscribers.has(key)) subscribers.set(key, new Set());
  subscribers.get(key).add(res);

  // Comment lines keep proxies from closing an idle connection.
  const heartbeat = setInterval(() => res.write(': ping\n\n'), HEARTBEAT_MS);

  req.on('close', () => {
    clearInterval(heartbeat);
    const set = subscribers.get(key);
    if (set) {
      set.delete(res);
      if (set.size === 0) subscribers.delete(key);
    }
  });
}

/** scope: { admin, account } of the chat the event is about. */
function publish(scope, event, data) {
  const set = subscribers.get(scopeKey(scope));
  if (!set) return;
  for (const res of set) {
    try {
      write(res, event, data);
    } catch {
      // A broken connection is cleaned up by its "close" handler.
    }
  }
}

module.exports = { subscribe, publish };
