/** Sends the board to the user's own Google Apps Script web app, which writes it into a Google Doc. */

const SCRIPT_URL = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec\/?$/;

export const isSyncUrl = (url: string) => SCRIPT_URL.test(url.trim());

export interface SyncResult {
  /** True when the script confirmed the write. False when the request went out but no answer could be read. */
  confirmed: boolean;
  docUrl?: string;
}

export interface SyncPayload {
  /** Markdown with {{picture N}} lines where images[N] goes. */
  markdown: string;
  /** Base64 PNGs, one per page ('' for none). */
  images?: string[];
}

export async function pushToDrive(url: string, payload: SyncPayload): Promise<SyncResult> {
  // text/plain keeps this a "simple" request (no CORS preflight, which Apps Script can't answer).
  const init: RequestInit = { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) };
  let res: Response;
  try {
    res = await fetch(url, { ...init, redirect: 'follow' });
  } catch {
    // Some browsers block reading the reply. Send it anyway; the Doc is still written.
    await fetch(url, { ...init, mode: 'no-cors' });
    return { confirmed: false };
  }
  if (!res.ok) throw new Error(`Sync failed (${res.status})`);
  const body = (await res.json().catch(() => null)) as { ok?: boolean; docUrl?: string; error?: string } | null;
  if (!body?.ok) throw new Error(body?.error ?? 'Sync failed');
  return { confirmed: true, docUrl: typeof body.docUrl === 'string' ? body.docUrl : undefined };
}

/** Best effort when the app is being closed: fire and forget, text only (pictures are too big for this). */
export function pushOnExit(url: string, markdown: string) {
  const body = JSON.stringify({ markdown });
  if (body.length > 60_000) return; // keepalive requests are capped at 64 KB
  void fetch(url, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body }).catch(
    () => undefined,
  );
}
