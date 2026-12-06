import { useHost } from '../../core/app';
import { useStorage } from '../../core/storage';
import { Button, Card, Screen, StatTile } from '../../core/ui';
import { storage } from './storage';
import './template.css';

/** Default export is required: the hub lazy-loads it via manifest.load. */
export default function TemplateApp() {
  const host = useHost();
  const { data, update } = useStorage(storage);

  const tap = () => {
    // Save immediately after every action.
    void update((d) => ({ count: d.count + 1, lastTapAt: new Date().toISOString() }));
    host.setResumePoint('Counter');
  };

  return (
    <Screen onBack={host.exit} backLabel="Back to hub" title="Template">
      <div className="tpl-body">
        <StatTile label="Taps" value={data.count} />
        <Card tone="muted">This counter is saved in IndexedDB under this app’s own namespace.</Card>
        <Button block onClick={tap}>Tap</Button>
      </div>
    </Screen>
  );
}
