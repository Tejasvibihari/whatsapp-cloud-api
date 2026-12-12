import { useEffect, useRef, useState } from 'react';
import axiosClient from '@/api/axiosClient';
import { ENDPOINTS } from '@/api/endpoints';
import { sessionStore } from '@/services/authService';
import { accountStore, metaStore } from '@/services/accountService';

const MAX_BACKOFF_MS = 30000;

/** Splits a Server-Sent Events buffer into complete events; returns the unparsed rest. */
function drain(buffer, emit) {
  const blocks = buffer.replace(/\r\n/g, '\n').split('\n\n');
  const rest = blocks.pop();
  for (const block of blocks) {
    let event = 'message';
    const data = [];
    for (const line of block.split('\n')) {
      if (line.startsWith('event:')) event = line.slice(6).trim();
      else if (line.startsWith('data:')) data.push(line.slice(5).trimStart());
    }
    if (data.length) {
      try {
        emit(event, JSON.parse(data.join('\n')));
      } catch {
        // Ignore a malformed event rather than dropping the stream.
      }
    }
  }
  return rest;
}

/**
 * Keeps a live connection to the inbox event stream and calls onEvent(type, data)
 * for "message", "status" and "read". After a reconnect it calls onEvent('resync')
 * so the page can reload whatever it missed while offline.
 *
 * Uses fetch rather than EventSource so the token goes in a header, not the URL.
 * Returns 'connecting' | 'live' | 'reconnecting'.
 */
export function useInboxStream(onEvent) {
  const [status, setStatus] = useState('connecting');
  const handler = useRef(onEvent);
  handler.current = onEvent;

  useEffect(() => {
    let stopped = false;
    let controller = null;
    let timer = null;
    let attempt = 0;
    let connectedBefore = false;

    const url = `${axiosClient.defaults.baseURL}${ENDPOINTS.CONVERSATIONS}/stream`;

    const scheduleReconnect = () => {
      if (stopped) return;
      setStatus('reconnecting');
      const delay = Math.min(MAX_BACKOFF_MS, 1000 * 2 ** attempt++);
      timer = setTimeout(connect, delay);
    };

    async function connect() {
      controller = new AbortController();
      try {
        const res = await fetch(url, {
          headers: {
            Accept: 'text/event-stream',
            Authorization: `Bearer ${sessionStore.token()}`,
            ...(metaStore.get() && { 'X-Meta-Account-Id': metaStore.get() }),
            ...(accountStore.get() && { 'X-Account-Id': accountStore.get() }),
          },
          cache: 'no-store',
          signal: controller.signal,
        });
        if (res.status === 401) {
          sessionStore.clear();
          window.location.assign('/login');
          return;
        }
        if (!res.ok || !res.body) throw new Error(`Stream failed (${res.status})`);

        const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
        let buffer = '';
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer = drain(buffer + value, (event, data) => {
            if (event === 'ready') {
              attempt = 0;
              setStatus('live');
              if (connectedBefore) handler.current('resync');
              connectedBefore = true;
            } else {
              handler.current(event, data);
            }
          });
        }
        scheduleReconnect(); // server closed the stream
      } catch {
        if (!stopped) scheduleReconnect();
      }
    }

    connect();
    return () => {
      stopped = true;
      clearTimeout(timer);
      controller?.abort();
    };
  }, []);

  return status;
}
