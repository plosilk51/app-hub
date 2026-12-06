import { useRef, useState } from 'react';
import { createBackup, deliverBackupFile, parseBackup, restoreBackup, type BackupFile } from '../core/storage';
import { Button, Card, CheckIcon, CrossIcon, Screen, Switch } from '../core/ui';
import { AppIcon } from './AppIcon';
import { backupAgeText, updateHubState, useHubState } from './hubState';
import { apps, getApp } from './registry';
import { goHome } from './router';

type Notice = { ok: boolean; text: string } | null;

export function SettingsScreen() {
  const hub = useHubState();
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<BackupFile | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [busy, setBusy] = useState(false);

  async function onExport() {
    setBusy(true);
    try {
      const file = await createBackup();
      const result = await deliverBackupFile(file);
      if (result !== 'cancelled') {
        updateHubState({ lastExportAt: file.exportedAt });
        setNotice({ ok: true, text: 'Backup exported. Keep the file somewhere safe (Files, iCloud, Drive).' });
      }
    } catch (e) {
      setNotice({ ok: false, text: `Export failed: ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      setBusy(false);
    }
  }

  async function onPickFile(f: File | undefined) {
    if (!f) return;
    try {
      setPending(parseBackup(await f.text()));
      setNotice(null);
    } catch (e) {
      setNotice({ ok: false, text: e instanceof Error ? e.message : String(e) });
    } finally {
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  async function onConfirmImport() {
    if (!pending) return;
    setBusy(true);
    try {
      const r = await restoreBackup(pending);
      setNotice(
        r.failed.length
          ? { ok: false, text: `Restored with problems: ${r.failed.map((f) => `${f.appId} (${f.error})`).join(', ')}` }
          : { ok: true, text: `Restored ${r.restored.length} app${r.restored.length === 1 ? '' : 's'}.` },
      );
    } catch (e) {
      setNotice({ ok: false, text: `Import failed: ${e instanceof Error ? e.message : String(e)}` });
    } finally {
      setPending(null);
      setBusy(false);
    }
  }

  return (
    <Screen onBack={goHome} backLabel="Back to hub" title="Settings">
      <div className="hub-settings">
        <section>
          <h2 className="hub-h2">Backup</h2>
          <Card>
            <p className="hub-p">
              Your progress lives only on this phone, inside this app. Export a backup file now and then, and import it if
              you reinstall or switch phones.
            </p>
            <p className="hub-p muted">{capitalize(backupAgeText(hub))}</p>
            <div className="hub-row">
              <Button block onClick={onExport} disabled={busy}>Export</Button>
              <Button block variant="secondary" onClick={() => fileInput.current?.click()} disabled={busy}>Import</Button>
            </div>
            <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={(e) => onPickFile(e.target.files?.[0])} />

            {pending && (
              <div className="hub-confirm" role="alertdialog" aria-label="Confirm import">
                <p className="hub-p">
                  Replace data from the backup of <strong>{new Date(pending.exportedAt).toLocaleString()}</strong>? This
                  overwrites the current data for:
                </p>
                <ul className="hub-list">
                  {Object.entries(pending.apps).map(([id, rec]) => (
                    <li key={id}>
                      {getApp(id)?.name ?? id} <span className="muted">· schema v{rec.schemaVersion}</span>
                    </li>
                  ))}
                </ul>
                <p className="hub-p muted">Apps not in the file are left as they are.</p>
                <div className="hub-row">
                  <Button block variant="dark" onClick={onConfirmImport} disabled={busy}>Replace data</Button>
                  <Button block variant="secondary" onClick={() => setPending(null)}>Cancel</Button>
                </div>
              </div>
            )}

            {notice && (
              <p className={`hub-notice ${notice.ok ? 'is-ok' : 'is-err'}`} role="status">
                {notice.ok ? <CheckIcon size={18} /> : <CrossIcon size={18} />} {notice.text}
              </p>
            )}
          </Card>
        </section>

        <section>
          <h2 className="hub-h2">Installed apps</h2>
          <Card padded={false}>
            {apps.map((app) => (
              <div key={app.id} className="hub-applist__row">
                <AppIcon app={app} size={36} />
                <div className="hub-applist__text">
                  <div className="hub-applist__name">{app.name}</div>
                  <div className="hub-applist__path muted">src/apps/{app.id}/</div>
                </div>
                <div className="hub-applist__ver muted num">v{app.version}</div>
              </div>
            ))}
          </Card>
        </section>

        <section>
          <h2 className="hub-h2">Adding an app</h2>
          <Card tone="muted">
            <ol className="hub-steps">
              <li>Open a new Claude Code conversation in this repo and run <code>/new-game</code> with a short description.</li>
              <li>It copies <code>src/apps/_template</code> to a new folder and builds the app there.</li>
              <li>It runs <code>npm run check</code> and commits. Push, and the app appears here after the next deploy.</li>
            </ol>
          </Card>
        </section>

        <section>
          <h2 className="hub-h2">Preferences</h2>
          <Card>
            <Switch label="Sounds" checked={hub.sounds} onChange={(sounds) => updateHubState({ sounds })} />
          </Card>
        </section>

        <p className="hub-version muted">App hub v{__APP_VERSION__}</p>
      </div>
    </Screen>
  );
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
