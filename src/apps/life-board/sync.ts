/** Sends the board to the user's own Google Apps Script web app, which writes it into a Google Doc. */

// Personal accounts: /macros/s/<id>/exec. Google Workspace accounts: /a/macros/<domain>/s/<id>/exec (or the older
// /a/<domain>/macros/s/<id>/exec).
const SCRIPT_URL = /^https:\/\/script\.google\.com\/(?:a\/macros\/[^/?#]+\/s|(?:a\/[^/?#]+\/)?macros\/s)\/[\w-]+\/exec$/;

/** Trims spaces, a trailing slash and any ?query or #hash that came along with a copied URL. */
export const normalizeSyncUrl = (url: string) => url.trim().replace(/[?#].*$/, '').replace(/\/+$/, '');

export const isSyncUrl = (url: string) => SCRIPT_URL.test(normalizeSyncUrl(url));

export interface SyncPayload {
  /** Markdown with {{picture N}} lines where images[N] goes. */
  markdown: string;
  /** Base64 PNGs, one per page ('' for none). */
  images?: string[];
}

export type SyncErrorKind =
  /** The request went out but Google sent no readable answer: usually the deployment isn't open to "Anyone". */
  | 'no-answer'
  /** The script ran and reported an error. */
  | 'script'
  /** No network. */
  | 'offline';

export class SyncError extends Error {
  constructor(
    readonly kind: SyncErrorKind,
    message: string,
  ) {
    super(message);
  }
}

export interface SyncResult {
  docUrl?: string;
}

export async function pushToDrive(url: string, payload: SyncPayload): Promise<SyncResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new SyncError('offline', 'Offline');
  const target = normalizeSyncUrl(url);
  // text/plain keeps this a "simple" request (no CORS preflight, which Apps Script can't answer).
  const init: RequestInit = { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) };
  let res: Response;
  try {
    res = await fetch(target, { ...init, redirect: 'follow' });
  } catch {
    // Google answered with something the browser won't let us read (typically a sign-in page because the
    // deployment is "Only myself" or "Anyone with a Google account"). Send it blind anyway, but report it.
    await fetch(target, { ...init, mode: 'no-cors' }).catch(() => undefined);
    throw new SyncError('no-answer', 'Google sent no answer');
  }
  const text = await res.text().catch(() => '');
  type Reply = { ok?: boolean; docUrl?: string; error?: string };
  let body: Reply | null;
  try {
    body = JSON.parse(text) as Reply;
  } catch {
    body = null;
  }
  if (!res.ok || !body) throw new SyncError('no-answer', `Unexpected answer (${res.status})`);
  if (!body.ok) throw new SyncError('script', body.error ?? 'The script reported an error');
  return { docUrl: typeof body.docUrl === 'string' ? body.docUrl : undefined };
}

/** Best effort when the app is being closed: fire and forget, text only (pictures are too big for this). */
export function pushOnExit(url: string, markdown: string) {
  const body = JSON.stringify({ markdown });
  if (body.length > 60_000) return; // keepalive requests are capped at 64 KB
  void fetch(normalizeSyncUrl(url), {
    method: 'POST',
    mode: 'no-cors',
    keepalive: true,
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body,
  }).catch(() => undefined);
}
