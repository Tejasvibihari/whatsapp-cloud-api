import { useEffect } from 'react';

/** Calls `onDismiss` on outside pointer-down or Escape while `active`. */
export function useDismiss(refs, active, onDismiss) {
  useEffect(() => {
    if (!active) return undefined;
    const list = Array.isArray(refs) ? refs : [refs];

    const onPointer = (e) => {
      if (list.some((r) => r.current?.contains(e.target))) return;
      onDismiss('outside');
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onDismiss('escape');
      }
    };

    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, onDismiss]);
}
