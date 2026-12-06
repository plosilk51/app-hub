import { useSyncExternalStore } from 'react';

export type Route = { name: 'home' } | { name: 'settings' } | { name: 'app'; id: string };

export function parseHash(hash: string): Route {
  const h = hash.replace(/^#\/?/, '');
  if (h === 'settings') return { name: 'settings' };
  const m = /^app\/([a-z0-9-]+)$/.exec(h);
  if (m?.[1]) return { name: 'app', id: m[1] };
  return { name: 'home' };
}

const subscribe = (l: () => void) => {
  window.addEventListener('hashchange', l);
  return () => window.removeEventListener('hashchange', l);
};

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  return parseHash(hash);
}

/** True when the current page was pushed from the hub home, so "back" can pop history. */
let pushedFromHome = false;

export function navigate(to: '#/' | '#/settings' | `#/app/${string}`) {
  if (to === '#/') return goHome();
  pushedFromHome = parseHash(window.location.hash).name === 'home';
  window.location.hash = to;
}

export function goHome() {
  if (pushedFromHome) {
    pushedFromHome = false;
    window.history.back();
  } else {
    window.location.replace('#/');
  }
}
