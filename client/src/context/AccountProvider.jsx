import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ROLES } from '@/config/navigation';
import { useAuth } from '@/hooks/useAuth';
import { accountStore, metaAccountService, metaStore } from '@/services/accountService';
import { AccountContext } from './accountContext';

const defaultNumber = (meta) => meta?.numbers.find((n) => n.isDefault && n.onMeta !== false) ?? meta?.numbers.find((n) => n.onMeta !== false) ?? meta?.numbers[0] ?? null;

/** Keeps the stored selection if it still exists, otherwise falls back to the defaults. */
function reconcile(metas, wantedMeta, wantedNumber) {
  if (!metas.length) return { metaId: null, numberId: null };
  const meta =
    metas.find((m) => m.id === wantedMeta) ??
    metas.find((m) => m.numbers.some((n) => n.id === wantedNumber)) ??
    metas.find((m) => m.isDefault) ??
    metas[0];
  const number = meta.numbers.find((n) => n.id === wantedNumber) ?? defaultNumber(meta);
  return { metaId: meta.id, numberId: number?.id ?? null };
}

/**
 * Loads the admin's Meta accounts (each with its phone numbers) and remembers
 * which account and number are selected in the top bar. Switching changes the
 * headers of every request; the layout remounts the page so it reloads.
 */
export function AccountProvider({ children }) {
  const { user } = useAuth();
  const enabled = user?.role === ROLES.ADMIN;
  const [metas, setMetas] = useState(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState(null);
  const [selection, setSelection] = useState(() => ({ metaId: metaStore.get(), numberId: accountStore.get() }));
  const selectionRef = useRef(selection);

  const select = useCallback((next) => {
    metaStore.set(next.metaId);
    accountStore.set(next.numberId);
    selectionRef.current = next;
    setSelection(next);
  }, []);

  const reload = useCallback(async () => {
    setError(null);
    try {
      const list = await metaAccountService.list();
      setMetas(list);
      const next = reconcile(list, selectionRef.current.metaId, selectionRef.current.numberId);
      if (next.metaId !== selectionRef.current.metaId || next.numberId !== selectionRef.current.numberId) select(next);
      return list;
    } catch (err) {
      setError(err);
      return null;
    } finally {
      setLoading(false);
    }
  }, [select]);

  useEffect(() => {
    if (enabled) reload();
  }, [enabled, reload]);

  const value = useMemo(() => {
    const list = metas ?? [];
    const activeMeta = list.find((m) => m.id === selection.metaId) ?? null;
    const activeNumber = activeMeta?.numbers.find((n) => n.id === selection.numberId) ?? null;
    return {
      enabled,
      metas: list,
      loaded: metas !== null,
      loading,
      error,
      activeMeta,
      activeNumber,
      activeMetaId: enabled ? activeMeta?.id ?? null : null,
      activeNumberId: enabled ? activeNumber?.id ?? null : null,
      /** Selects a Meta account and its default number. */
      switchMeta: (metaId) => select({ metaId, numberId: defaultNumber(list.find((m) => m.id === metaId))?.id ?? null }),
      /** Selects a number (and its Meta account). */
      switchNumber: (numberId) => {
        const meta = list.find((m) => m.numbers.some((n) => n.id === numberId));
        if (meta) select({ metaId: meta.id, numberId });
      },
      reload,
    };
  }, [enabled, metas, selection, loading, error, select, reload]);

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}
