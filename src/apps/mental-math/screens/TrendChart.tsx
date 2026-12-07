import { useState } from 'react';
import { niceAxis, type TrendPoint } from '../logic/trend';
import { formatSeconds } from '../logic/stats';

interface Props {
  points: TrendPoint[];
  capMs: number;
}

const W = 340;
const H = 180;
const PAD = { l: 36, r: 12, t: 12, b: 24 };
const dateFmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });

/** Median time per session (single series, so no legend box). Tap for details. */
export function TrendChart({ points, capMs }: Props) {
  const [active, setActive] = useState<number | null>(null);
  if (points.length === 0) return <p className="muted mm-p">Play a session in this range to see your trend.</p>;

  const { max, ticks } = niceAxis(Math.max(capMs, ...points.map((p) => p.medianMs)));
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const x = (i: number) => PAD.l + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw);
  const y = (ms: number) => PAD.t + ih - (ms / max) * ih;
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.medianMs).toFixed(1)}`).join(' ');
  const last = points.length - 1;
  const shown = active ?? last;
  const pt = points[shown]!;

  const onPointer = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    let best = 0;
    points.forEach((_, i) => {
      if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i;
    });
    setActive(best);
  };

  return (
    <div className="mm-trend">
      <div className="mm-trend__tip num" aria-live="polite">
        <strong>{formatSeconds(pt.medianMs)}</strong>
        <span className="muted"> median · {Math.round(pt.accuracy * 100)}% right · {dateFmt.format(new Date(pt.date))}{shown === last ? ' · latest' : ''}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mm-trend__svg" onPointerDown={onPointer} onPointerMove={(e) => e.buttons && onPointer(e)} role="img"
        aria-label={`Median time per session, ${points.length} sessions, latest ${formatSeconds(points[last]!.medianMs)}`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} className="mm-trend__grid" />
            <text x={PAD.l - 6} y={y(t) + 4} className="mm-trend__label" textAnchor="end">{t / 1000}s</text>
          </g>
        ))}
        {capMs <= max && (
          <g>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(capMs)} y2={y(capMs)} className="mm-trend__cap" />
            <text x={W - PAD.r} y={y(capMs) - 4} className="mm-trend__label" textAnchor="end">limit</text>
          </g>
        )}
        <line x1={x(shown)} x2={x(shown)} y1={PAD.t} y2={PAD.t + ih} className="mm-trend__cross" />
        <path d={path} className="mm-trend__line" />
        {points.map((p, i) => (
          <circle key={p.session} cx={x(i)} cy={y(p.medianMs)} r={i === shown ? 5 : 4} className={`mm-trend__dot ${i === shown ? 'is-active' : ''}`} />
        ))}
        <text x={PAD.l} y={H - 6} className="mm-trend__label">{dateFmt.format(new Date(points[0]!.date))}</text>
        {last > 0 && <text x={W - PAD.r} y={H - 6} className="mm-trend__label" textAnchor="end">{dateFmt.format(new Date(points[last]!.date))}</text>}
      </svg>
    </div>
  );
}
