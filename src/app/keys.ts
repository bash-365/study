import { useEffect, useRef } from 'react';

/** Single keys, as long as nobody is typing and no modifier is held. */
export function useKeys(keys: Record<string, (() => void) | undefined>) {
  const current = useRef(keys);
  useEffect(() => {
    current.current = keys;
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
      const at = event.target as HTMLElement;
      const field =
        at.closest?.('textarea, select, [contenteditable], dialog') ||
        (at instanceof HTMLInputElement && !['radio', 'checkbox'].includes(at.type));
      if (field) return;
      // Enter belongs to a button or a link that has the focus.
      if (event.key === 'Enter' && at.closest?.('button, a, summary')) return;
      const act = current.current[event.key.length === 1 ? event.key.toLowerCase() : event.key];
      if (!act) return;
      event.preventDefault();
      act();
    };
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);
}
