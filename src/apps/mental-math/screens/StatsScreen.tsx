import { useMemo, useState } from 'react';
import { useStorage } from '../../../core/storage';
import { Card, Screen, SegmentedControl, StatTile } from '../../../core/ui';
import { cellStats, gridSeenShare } from '../logic/heatmap';
import { ENGINES, MODES } from '../logic/modes';
import { memStats } from '../logic/modes/memory';
import { weakKeys } from '../logic/modes/pool';
import { MUL_RANGES } from '../logic/ranges';
import { sessionTrend } from '../logic/trend';
import { capFor, storage } from '../storage';
import { Heatmap } from './Heatmap';
import { TrendChart } from './TrendChart';

export function StatsScreen({ onBack }: { onBack: () => void }) {
  const { data } = useStorage(storage);
  const { attempts, prefs } = data;
  const [trendRange, setTrendRange] = useState(prefs.rangeByMode.mul);

  const s = useMemo(() => {
    const cells = cellStats(attempts, (id) => capFor(prefs, id));
    // Weak spots across every mode and range (a cell counts once per mode).
    const weak = new Set<string>();
    for (const m of MODES)
      for (const r of ENGINES[m].ranges) for (const k of weakKeys(ENGINES[m].pool(r.id), attempts, capFor(prefs, r.capKey))) weak.add(`${m}:${k}`);
    return { cells, seen: gridSeenShare(cells), weak: weak.size };
  }, [attempts, prefs]);
  const mem = useMemo(() => memStats(attempts), [attempts]);
  const trend = useMemo(() => sessionTrend(attempts, 'mul', trendRange), [attempts, trendRange]);

  return (
    <Screen onBack={onBack} title="Stats">
      <div className="mm-stats">
        <div className="mm-tiles">
          <StatTile label="Grid seen" value={`${(s.seen * 100).toFixed(s.seen > 0 && s.seen < 0.1 ? 1 : 0)}%`} hint="of 99×99" />
          <StatTile label="Weak spots" value={s.weak} />
          <StatTile label="Attempts" value={attempts.length.toLocaleString()} />
        </div>

        <section>
          <h2 className="mm-h2">Multiplication grid</h2>
          <Card>
            <Heatmap cells={s.cells} />
          </Card>
        </section>

        <section>
          <h2 className="mm-h2">Median time per session</h2>
          <SegmentedControl label="Range" value={trendRange} onChange={setTrendRange}
            options={MUL_RANGES.map((r) => ({ value: r.id, label: r.label }))} />
          <div className="mm-gap" />
          <Card>
            <TrendChart points={trend} capMs={capFor(prefs, trendRange)} />
          </Card>
        </section>

        {mem.length > 0 && (
          <section>
            <h2 className="mm-h2">Number memory</h2>
            <Card padded={false}>
              {mem.map((m) => (
                <div key={m.level.id} className="mm-memrow">
                  <span className="mm-memrow__label num">{m.level.label}</span>
                  <span className="mm-memrow__val num">{Math.round((m.recentAccuracy ?? 0) * 100)}%<small>last {Math.min(20, m.answers)}</small></span>
                  <span className="mm-memrow__val num">×{m.bestRun}<small>best run</small></span>
                  <span className="mm-memrow__val num">{m.answers}<small>answers</small></span>
                </div>
              ))}
            </Card>
          </section>
        )}
      </div>
    </Screen>
  );
}
