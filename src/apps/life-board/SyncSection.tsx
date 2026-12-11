import { useState } from 'react';
import { Button, CheckIcon } from '../../core/ui';
import { DRIVE_SCRIPT } from './driveScript';
import { setSync } from './logic/board';
import { isSyncUrl, normalizeSyncUrl } from './sync';
import type { LifeBoardData } from './types';
import type { SyncState } from './useDriveSync';

interface Props {
  data: LifeBoardData;
  sync: { state: SyncState; markdown: string; syncNow: () => void };
  update: (fn: (d: LifeBoardData) => LifeBoardData) => Promise<unknown>;
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function statusText(s: SyncState): string {
  switch (s.status) {
    case 'waiting':
    case 'syncing':
      return 'Syncing…';
    case 'synced':
      return `Synced at ${new Date(s.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`;
    case 'error':
      if (s.kind === 'offline') return 'You’re offline. It will sync when you’re back online.';
      if (s.kind === 'script') return `Your script reported a problem: ${s.message}`;
      return 'Google didn’t confirm the sync.';
    default:
      return 'Up to date';
  }
}

/** "Claude can read this": Google Doc sync settings and a manual copy button. */
export function SyncSection({ data, sync, update }: Props) {
  const url = data.prefs.syncUrl ?? '';
  const [draft, setDraft] = useState('');
  const [showSetup, setShowSetup] = useState(false);
  const [copied, setCopied] = useState<'' | 'board' | 'script'>('');
  const [bad, setBad] = useState(false);

  const copy = async (what: 'board' | 'script') => {
    if (await copyText(what === 'board' ? sync.markdown : DRIVE_SCRIPT)) {
      setCopied(what);
      window.setTimeout(() => setCopied(''), 2000);
    }
  };
  const connect = () => {
    const v = draft.trim();
    if (!isSyncUrl(v)) {
      setBad(true);
      return;
    }
    setBad(false);
    setDraft('');
    void update((d) => setSync(d, { syncUrl: normalizeSyncUrl(v), docUrl: '' }));
  };

  return (
    <div className="lb-sync">
      <h3 className="lb-h3">Claude can read this</h3>
      {isSyncUrl(url) ? (
        <>
          <p className="lb-meta lb-sync__status" role="status">
            {sync.state.status === 'synced' && <CheckIcon size={16} />}
            <span>Copies every page, with a picture of it, to a Google Doc in your Drive. {statusText(sync.state)}</span>
          </p>
          {sync.state.status === 'error' && sync.state.kind === 'no-answer' && (
            <div className="lb-meta lb-sync__fix">
              Usually this means the script isn’t open to the app yet. On script.google.com open your project, then:
              <ol>
                <li>Deploy → Manage deployments → the pencil icon.</li>
                <li>Execute as: Me. Who has access: Anyone (not “Anyone with a Google account”).</li>
                <li>Version: New version → Deploy, and allow access if asked.</li>
                <li>Back here, tap Sync now. The URL stays the same.</li>
              </ol>
            </div>
          )}
          <div className="lb-addrow">
            {data.prefs.docUrl && (
              <a className="lb-smallbtn lb-sync__open" href={data.prefs.docUrl} target="_blank" rel="noreferrer">
                Open the Doc
              </a>
            )}
            <button
              type="button"
              className="lb-smallbtn"
              onClick={sync.syncNow}
              disabled={sync.state.status === 'syncing'}
              aria-busy={sync.state.status === 'syncing'}
            >
              {sync.state.status === 'syncing' ? 'Syncing…' : 'Sync now'}
            </button>
            <button type="button" className="lb-smallbtn lb-sync__off" onClick={() => void update((d) => setSync(d, { syncUrl: '', docUrl: '' }))}>
              Turn off
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="lb-meta">
            Keep a copy of every page in a Google Doc in your Drive, so Claude can read it from any chat.{' '}
            <button type="button" className="lb-link lb-inline" onClick={() => setShowSetup((v) => !v)}>
              {showSetup ? 'Hide setup' : 'How to set it up'}
            </button>
          </p>
          {showSetup && (
            <ol className="lb-meta lb-sync__steps">
              <li>
                Copy the sync script.{' '}
                <button type="button" className="lb-link lb-inline" onClick={() => void copy('script')}>
                  {copied === 'script' ? 'Copied' : 'Copy script'}
                </button>
              </li>
              <li>On script.google.com, make a new project and paste it in, replacing what is there.</li>
              <li>Deploy → New deployment → Web app. Execute as: Me. Who has access: Anyone. Deploy, then allow access.</li>
              <li>Copy the Web app URL (it ends in /exec) and paste it below. Keep it private.</li>
            </ol>
          )}
          <div className="lb-addrow">
            <input
              className="lb-input"
              placeholder="Paste the Web app URL"
              aria-label="Sync script URL"
              inputMode="url"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                setBad(false);
              }}
              onKeyDown={(e) => e.key === 'Enter' && connect()}
            />
            <Button className="lb-addpage" onClick={connect}>
              Connect
            </Button>
          </div>
          {bad && <p className="lb-tip">That isn’t a Web app URL. It starts with https://script.google.com/macros/s/ and ends in /exec.</p>}
        </>
      )}
      <div className="lb-addrow">
        <button type="button" className="lb-smallbtn" onClick={() => void copy('board')}>
          {copied === 'board' ? 'Copied' : 'Copy board as text'}
        </button>
      </div>
    </div>
  );
}
