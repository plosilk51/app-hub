import { isSyncUrl, normalizeSyncUrl, pushToDrive, SyncError } from './sync';

describe('sync URL', () => {
  it('accepts personal and Google Workspace web app URLs, with stray spaces, slashes or queries', () => {
    expect(isSyncUrl('https://script.google.com/macros/s/AKfycbx-1_a/exec')).toBe(true);
    expect(isSyncUrl('  https://script.google.com/macros/s/AKfycbx/exec/ \n')).toBe(true);
    expect(isSyncUrl('https://script.google.com/macros/s/AKfycbx/exec?usp=sharing')).toBe(true);
    expect(isSyncUrl('https://script.google.com/a/macros/example.com/s/AKfycbx/exec')).toBe(true);
    expect(isSyncUrl('https://script.google.com/a/example.com/macros/s/AKfycbx/exec')).toBe(true);
    expect(normalizeSyncUrl(' https://script.google.com/macros/s/X/exec/?a=1 ')).toBe('https://script.google.com/macros/s/X/exec');
  });

  it('refuses other URLs, including the /dev test URL and the editor URL', () => {
    expect(isSyncUrl('https://script.google.com/macros/s/AKfycbx/dev')).toBe(false);
    expect(isSyncUrl('https://script.google.com/home/projects/abc/edit')).toBe(false);
    expect(isSyncUrl('https://example.com/macros/s/x/exec')).toBe(false);
    expect(isSyncUrl('')).toBe(false);
  });
});

describe('pushToDrive', () => {
  const url = 'https://script.google.com/macros/s/X/exec';
  afterEach(() => vi.unstubAllGlobals());

  it('returns the Doc link when the script confirms', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ ok: true, docUrl: 'https://docs.google.com/d/1' }))));
    await expect(pushToDrive(url, { markdown: 'x' })).resolves.toEqual({ docUrl: 'https://docs.google.com/d/1' });
  });

  it('reports "no-answer" when the browser cannot read the reply (deployment not open to Anyone)', async () => {
    const f = vi.fn(async (_u: string, init?: RequestInit) => {
      if (init?.mode === 'no-cors') return new Response(null);
      throw new TypeError('Failed to fetch');
    });
    vi.stubGlobal('fetch', f);
    await expect(pushToDrive(url, { markdown: 'x' })).rejects.toMatchObject({ kind: 'no-answer' });
    expect(f).toHaveBeenCalledTimes(2);
  });

  it('reports "no-answer" for a sign-in page and "script" for a script error', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>Sign in</html>')));
    await expect(pushToDrive(url, { markdown: 'x' })).rejects.toBeInstanceOf(SyncError);
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ ok: false, error: 'boom' }))));
    await expect(pushToDrive(url, { markdown: 'x' })).rejects.toMatchObject({ kind: 'script', message: 'boom' });
  });
});
