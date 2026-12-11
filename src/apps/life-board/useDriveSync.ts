import { useEffect, useMemo, useRef, useState } from 'react';
import { setSync } from './logic/board';
import { boardToMarkdown } from './logic/export';
import { renderPagePictures } from './picture';
import { isSyncUrl, pushOnExit, pushToDrive } from './sync';
import type { LifeBoardData } from './types';

export type SyncState =
  | { status: 'off' }
  | { status: 'waiting' | 'syncing' }
  | { status: 'synced'; at: number; confirmed: boolean }
  | { status: 'error'; message: string };

const DEBOUNCE_MS = 2500;
const RETRY_MS = 60_000;

/**
 * Keeps the Google Doc copy up to date: after a change settles, and once each time the app opens.
 * Only the text export is compared (it includes positions, so moving a box syncs too); saving the Doc link doesn't loop.
 */
export function useDriveSync(
  data: LifeBoardData,
  ready: boolean,
  update: (fn: (d: LifeBoardData) => LifeBoardData) => Promise<unknown>,
): { state: SyncState; markdown: string; syncNow: () => void } {
  const url = data.prefs.syncUrl ?? '';
  const markdown = useMemo(() => boardToMarkdown(data), [data]);
  const [state, setState] = useState<SyncState>({ status: 'off' });
  const sent = useRef<{ url: string; markdown: string } | null>(null);
  const latest = useRef({ url, markdown });
  const dataRef = useRef(data);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    latest.current = { url, markdown };
    dataRef.current = data;
  }, [url, markdown, data]);

  useEffect(() => {
    if (!ready || !isSyncUrl(url)) return;
    if (sent.current?.url === url && sent.current.markdown === markdown) return;
    let alive = true;
    const wait = window.setTimeout(() => {
      if (alive) setState({ status: 'waiting' });
    }, 0);
    const timer = window.setTimeout(async () => {
      setState({ status: 'syncing' });
      try {
        const latestData = dataRef.current;
        const r = await pushToDrive(url, {
          markdown: boardToMarkdown(latestData, { pictures: true }),
          images: renderPagePictures(latestData),
        });
        sent.current = { url, markdown };
        if (!alive) return;
        setState({ status: 'synced', at: Date.now(), confirmed: r.confirmed });
        if (r.docUrl) void update((d) => (d.prefs.docUrl === r.docUrl ? d : setSync(d, { docUrl: r.docUrl })));
      } catch (e) {
        if (!alive) return;
        setState({ status: 'error', message: e instanceof Error ? e.message : String(e) });
        window.setTimeout(() => setNonce((n) => n + 1), RETRY_MS);
      }
    }, DEBOUNCE_MS);
    return () => {
      alive = false;
      window.clearTimeout(wait);
      window.clearTimeout(timer);
    };
  }, [ready, url, markdown, update, nonce]);

  // Closing or hiding the app inside the debounce window: send what we have.
  useEffect(() => {
    const onHide = () => {
      const { url: u, markdown: m } = latest.current;
      if (document.visibilityState !== 'hidden' || !isSyncUrl(u)) return;
      if (sent.current?.url === u && sent.current.markdown === m) return;
      pushOnExit(u, m);
      sent.current = { url: u, markdown: m };
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);

  const shown: SyncState = isSyncUrl(url) ? state : { status: 'off' };
  return {
    state: shown,
    markdown,
    syncNow: () => {
      sent.current = null;
      setNonce((n) => n + 1);
    },
  };
}
