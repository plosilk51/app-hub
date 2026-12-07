import { useSyncExternalStore } from 'react';
import type { ThemePref } from './types';

const QUERY = '(prefers-color-scheme: dark)';
const mq = () => (typeof matchMedia === 'function' ? matchMedia(QUERY) : null);
const subscribe = (fn: () => void) => {
  const m = mq();
  m?.addEventListener('change', fn);
  return () => m?.removeEventListener('change', fn);
};
const systemDark = () => Boolean(mq()?.matches);

/** The theme to show: the saved choice, or the system's when it is 'system'. */
export function useResolvedTheme(pref: ThemePref): 'light' | 'dark' {
  const dark = useSyncExternalStore(subscribe, systemDark, () => false);
  if (pref === 'light' || pref === 'dark') return pref;
  return dark ? 'dark' : 'light';
}
