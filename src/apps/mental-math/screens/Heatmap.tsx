import { useMemo, useState } from 'react';
import { Button, CheckIcon, CrossIcon } from '../../../core/ui';
import { blockStats, GROUPS, SPEED_BUCKETS, type CellStat } from '../logic/heatmap';
import { cellKey } from '../logic/ranges';
import { formatSeconds } from '../logic/stats';

/** One-hue sequential ramp (success green), darkest = fastest. Unseen uses the muted surface. */
export const SPEED_COLORS = ['#2C4423', '#4D6B3F', '#749461', '#A2BA90', '#CCDABF'];
const UNSEEN = 'var(--color-surface-muted)';
const colorOf = (bucket: number) => (bucket < 0 ? UNSEEN : SPEED_COLORS[bucket]!);
const groupLabel = ([lo, hi]: [number, number]) => `${lo}–${hi}`;

interface Props {
  cells: Map<string, CellStat>;
}

/** 99×99 multiplication heatmap: tens blocks when zoomed out, single cells when zoomed in. */
export function Heatmap({ cells }: Props) {
  const blocks = useMemo(() => blockStats(cells), [cells]);
  const [zoom, setZoom] = useState<{ row: number; col: number } | null>(null);
  const [picked, setPicked] = useState<{ a: number; b: number } | null>(null);

  if (zoom) {
    const rows = GROUPS[zoom.row]!;
    const cols = GROUPS[zoom.col]!;
    const rowVals = range(rows);
    const colVals = range(cols);
    const stat = picked ? cells.get(cellKey(picked.a, picked.b)) : undefined;
    return (
      <div className="mm-heat">
        <div className="mm-heat__bar">
          <Button variant="secondary" onClick={() => { setZoom(null); setPicked(null); }}>All tens</Button>
          <span className="num muted">{groupLabel(rows)} × {groupLabel(cols)}</span>
        </div>
        <div className="mm-heat__grid" style={{ gridTemplateColumns: `28px repeat(${colVals.length}, 1fr)` }} role="grid" aria-label="Cells">
          <span />
          {colVals.map((c) => <span key={c} className="mm-heat__axis num">{c}</span>)}
          {rowVals.map((r) => [
            <span key={`h${r}`} className="mm-heat__axis num">{r}</span>,
            ...colVals.map((c) => {
              const s = cells.get(cellKey(r, c));
              const on = picked?.a === r && picked.b === c;
              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  className={`mm-heat__cell ${on ? 'is-picked' : ''}`}
                  style={{ background: colorOf(s ? s.bucket : -1) }}
                  aria-label={`${r} × ${c}: ${s ? `median ${formatSeconds(s.medianMs)}` : 'not seen'}`}
                  onClick={() => setPicked({ a: r, b: c })}
                />
              );
            }),
          ])}
        </div>
        <div className="mm-heat__tip" aria-live="polite">
          {picked ? (
            <>
              <strong className="num">{picked.a} × {picked.b} = {picked.a * picked.b}</strong>
              {stat ? (
                <span className="num">
                  median {formatSeconds(stat.medianMs)} of {formatSeconds(stat.capMs)} · {stat.attempts} {stat.attempts === 1 ? 'try' : 'tries'} · last{' '}
                  {stat.lastCorrect ? <CheckIcon size={16} className="mm-ok" /> : <CrossIcon size={16} className="mm-bad" />}
                </span>
              ) : (
                <span className="muted">Not seen yet</span>
              )}
            </>
          ) : (
            <span className="muted">Tap a cell for details.</span>
          )}
        </div>
        <Legend />
      </div>
    );
  }

  return (
    <div className="mm-heat">
      <div className="mm-heat__grid" style={{ gridTemplateColumns: `40px repeat(10, 1fr)` }} role="grid" aria-label="Tens blocks">
        <span />
        {GROUPS.map((g) => <span key={g[0]} className="mm-heat__axis mm-heat__axis--top num">{g[0]}</span>)}
        {GROUPS.map((g, row) => [
          <span key={`h${row}`} className="mm-heat__axis num">{groupLabel(g)}</span>,
          ...blocks
            .filter((b) => b.row === row)
            .map((b) => (
              <button
                key={`${b.row}-${b.col}`}
                type="button"
                className="mm-heat__cell mm-heat__block"
                aria-label={`${groupLabel(GROUPS[b.row]!)} × ${groupLabel(GROUPS[b.col]!)}: ${b.seen} of ${b.total} seen`}
                onClick={() => setZoom({ row: b.row, col: b.col })}
              >
                {b.seen > 0 && (
                  // Area = share of the block seen; color = median speed of what's seen.
                  <span className="mm-heat__fill" style={{ background: colorOf(b.bucket), width: `${fillPct(b.seen, b.total)}%`, height: `${fillPct(b.seen, b.total)}%` }} />
                )}
              </button>
            )),
        ])}
      </div>
      <p className="mm-heat__hint muted">Color = median speed vs the time limit. Square size = how much of that block you’ve seen. Tap a block to zoom in.</p>
      <Legend />
    </div>
  );
}

function Legend() {
  return (
    <div className="mm-legend" aria-label="Legend">
      <span className="muted">Fast</span>
      {SPEED_COLORS.map((c, i) => (
        <span key={c} className="mm-legend__sw" style={{ background: c }} title={SPEED_BUCKETS[i]!.label} />
      ))}
      <span className="muted">Slow</span>
      <span className="mm-legend__sw mm-legend__sw--unseen" />
      <span className="muted">Not seen</span>
    </div>
  );
}

/** Square side for a coverage share: area ∝ share, but never too small to see. */
function fillPct(seen: number, total: number) {
  return Math.max(30, Math.round(Math.sqrt(seen / total) * 100));
}

function range([lo, hi]: [number, number]) {
  return Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
}
