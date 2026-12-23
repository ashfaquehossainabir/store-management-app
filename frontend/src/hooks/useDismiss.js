import { useEffect, useRef } from 'react';

/** Closes a popover on Escape, or on a press outside the element holding the returned ref. */
export function useDismiss(open, onClose) {
  const ref = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => !ref.current?.contains(e.target) && close.current();
    const onKey = (e) => e.key === 'Escape' && close.current();
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return ref;
}
