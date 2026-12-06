import { Card } from '../../../core/ui';
import type { FastWay } from '../logic/fastWay';

export function FastWayCard({ way, compact }: { way: FastWay; compact?: boolean }) {
  return (
    <Card tone="muted" className={`mm-fast ${compact ? 'is-compact' : ''}`}>
      <div className="mm-fast__head">
        <span className="mm-fast__eyebrow">Fast way</span>
        <span className="mm-fast__method">{way.method}</span>
      </div>
      <ol className="mm-fast__steps num">
        {way.steps.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ol>
    </Card>
  );
}
