import { useEffect, useState } from 'react';
import { conversationService } from '@/services/conversationService';

// Object URLs for already-downloaded media, shared across bubbles so scrolling
// or reopening a chat does not download the same file again.
const cache = new Map();
const MAX_CACHED = 60;

function remember(id, url) {
  cache.set(id, url);
  if (cache.size > MAX_CACHED) {
    const [oldestId, oldestUrl] = cache.entries().next().value;
    cache.delete(oldestId);
    URL.revokeObjectURL(oldestUrl);
  }
}

/** Registers an already-local copy (a file we just sent) so it is not downloaded again. */
export function primeMediaUrl(id, url) {
  if (id && url && !cache.has(id)) remember(id, url);
}

/** Downloads inbound media (with auth) when `enabled`, and returns { url, loading, error }. */
export function useMediaUrl(mediaId, enabled = true) {
  const [state, setState] = useState(() => ({ url: cache.get(mediaId) ?? null, loading: false, error: null }));

  useEffect(() => {
    if (!mediaId || !enabled) return undefined;
    if (cache.has(mediaId)) {
      setState({ url: cache.get(mediaId), loading: false, error: null });
      return undefined;
    }
    let active = true;
    setState({ url: null, loading: true, error: null });
    conversationService
      .media(mediaId)
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        remember(mediaId, url);
        if (active) setState({ url, loading: false, error: null });
      })
      .catch((error) => active && setState({ url: null, loading: false, error }));
    return () => {
      active = false;
    };
  }, [mediaId, enabled]);

  return state;
}
