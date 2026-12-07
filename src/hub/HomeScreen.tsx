import { Card, ChevronRightIcon, GearIcon, IconButton, Screen } from '../core/ui';
import { AppIcon } from './AppIcon';
import { backupAgeText, needsBackupReminder, useHubState } from './hubState';
import { apps, getApp, tileStat } from './registry';
import { navigate } from './router';

interface Props {
  onContinue: () => void;
}

const dateFmt = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

export function HomeScreen({ onContinue }: Props) {
  const hub = useHubState();
  const resumeApp = hub.resume ? getApp(hub.resume.appId) : undefined;
  const now = new Date();

  return (
    <Screen
      right={
        <IconButton aria-label="Settings" onClick={() => navigate('#/settings')}>
          <GearIcon />
        </IconButton>
      }
    >
      <div className="hub-home">
        <div>
          <div className="hub-date muted">{dateFmt.format(now)}</div>
          <h1 className="hub-title">My Projects</h1>
        </div>

        {needsBackupReminder(hub, now) && (
          <button type="button" className="hub-banner" onClick={() => navigate('#/settings')}>
            <span>It’s been a while since your last backup. Export your data to keep it safe.</span>
            <ChevronRightIcon size={20} />
          </button>
        )}

        {resumeApp && hub.resume && (
          <Card tone="dark" className="hub-continue" role="button" tabIndex={0} onClick={onContinue}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onContinue()}>
            <div className="hub-continue__text">
              <div className="hub-continue__eyebrow">Continue</div>
              <div className="hub-continue__name">{resumeApp.name}</div>
              <div className="hub-continue__label">{hub.resume.label}</div>
            </div>
            <span className="hub-continue__go" aria-hidden>
              <ChevronRightIcon />
            </span>
          </Card>
        )}

        <div className="hub-grid">
          {apps.map((app) => {
            const stat = tileStat(app);
            return (
              <button key={app.id} type="button" className="hub-tile" onClick={() => navigate(`#/app/${app.id}`)}>
                <AppIcon app={app} />
                <div className="hub-tile__name">{app.name}</div>
                <div className="hub-tile__stat">{stat ?? (app.kind === 'game' ? 'Game' : 'Tool')}</div>
              </button>
            );
          })}
        </div>

        <footer className="hub-footer muted">Works offline · {backupAgeText(hub, now)}</footer>
      </div>
    </Screen>
  );
}
