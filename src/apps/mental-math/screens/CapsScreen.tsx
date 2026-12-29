import { useStorage } from '../../../core/storage';
import { Button, Card, Screen } from '../../../core/ui';
import { DEFAULT_CAPS, MUL_RANGES } from '../logic/ranges';
import { formatSeconds } from '../logic/stats';
import { capFor, storage } from '../storage';

const ROWS = [
  ...MUL_RANGES.map((r) => ({ key: r.id, label: r.label })),
  { key: 'squares', label: 'Squares' },
  { key: 'percent', label: 'Percent' },
  { key: 'memory', label: 'Memory (typing)' },
];

export function CapsScreen({ onBack }: { onBack: () => void }) {
  const { data, update } = useStorage(storage);
  const set = (key: string, ms: number) =>
    void update((d) => ({ ...d, prefs: { ...d.prefs, caps: { ...d.prefs.caps, [key]: Math.max(1000, Math.min(60000, ms)) } } }));
  const reset = () => void update((d) => ({ ...d, prefs: { ...d.prefs, caps: {} } }));

  return (
    <Screen onBack={onBack} title="Time limits">
      <p className="muted mm-p">Time allowed per problem in Timed mode. Slower answers also count as weak spots. Divide uses the multiply limits of the same range. Memory counts only the typing, after the wait.</p>
      <Card padded={false}>
        {ROWS.map((r) => {
          const ms = capFor(data.prefs, r.key);
          return (
            <div key={r.key} className="mm-cap">
              <span className="mm-cap__label num">{r.label}</span>
              <button type="button" className="mm-step" aria-label={`Less time for ${r.label}`} onClick={() => set(r.key, ms - 1000)}>−</button>
              <span className="mm-cap__val num">{formatSeconds(ms)}</span>
              <button type="button" className="mm-step" aria-label={`More time for ${r.label}`} onClick={() => set(r.key, ms + 1000)}>+</button>
            </div>
          );
        })}
      </Card>
      <div className="mm-gap" />
      <Button variant="secondary" block onClick={reset} disabled={!Object.keys(data.prefs.caps).length}>
        Reset to defaults ({Object.values(DEFAULT_CAPS).length} limits)
      </Button>
    </Screen>
  );
}
