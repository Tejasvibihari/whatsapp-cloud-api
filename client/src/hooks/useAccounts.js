import { useContext } from 'react';
import { AccountContext } from '@/context/accountContext';

/**
 * Meta accounts of the admin and what the top bar has selected:
 * { metas, activeMeta, activeNumber, activeMetaId, activeNumberId,
 *   switchMeta(id), switchNumber(id), reload(), loaded, loading, error, enabled }
 */
export function useAccounts() {
  const ctx = useContext(AccountContext);
  if (!ctx) throw new Error('useAccounts must be used inside <AccountProvider>');
  return ctx;
}
