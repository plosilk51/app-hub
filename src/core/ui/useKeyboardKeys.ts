import { useEffect, useRef } from 'react';
import type { KeypadKey } from './Keypad';

/** Map a hardware keyboard onto Keypad keys (digits, Backspace, Enter, '.', '-'). */
export function useKeyboardKeys(onKey: (key: KeypadKey) => void, enabled = true) {
  const ref = useRef(onKey);
  useEffect(() => {
    ref.current = onKey;
  });
  useEffect(() => {
    if (!enabled) return;
    const handler = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      let k: KeypadKey | null = null;
      if (/^[0-9]$/.test(e.key)) k = e.key as KeypadKey;
      else if (e.key === 'Backspace') k = 'back';
      else if (e.key === 'Enter') k = 'enter';
      else if (e.key === '.' || e.key === ',') k = '.';
      else if (e.key === '-') k = '-';
      if (k) {
        e.preventDefault();
        ref.current(k);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [enabled]);
}
