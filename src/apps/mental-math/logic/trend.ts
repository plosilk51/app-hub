import { bySession, median } from './stats';
import type { Attempt, Mode } from './types';

export interface TrendPoint {
  session: string;
  date: string;
  medianMs: number;
  accuracy: number;
  count: number;
}

/** One point per 20-problem session (no sprints) in this mode and range (median of correct times), oldest first, last `limit`. */
export function sessionTrend(attempts: Attempt[], mode: Mode, rangeId: string, limit = 30): TrendPoint[] {
  const points: TrendPoint[] = [];
  for (const [session, list] of bySession(attempts)) {
    const first = list[0];
    if (!first || first.mode !== mode || first.range !== rangeId || first.sprint) continue;
    const m = median(list.filter((a) => a.correct).map((a) => a.timeMs));
    if (m === null) continue;
    points.push({ session, date: first.date, medianMs: m, accuracy: list.filter((a) => a.correct).length / list.length, count: list.length });
  }
  return points.slice(-limit);
}

/** "Nice" upper bound for a seconds axis and its ticks. */
export function niceAxis(maxMs: number): { max: number; ticks: number[] } {
  const maxS = Math.max(1, maxMs / 1000);
  const step = [0.5, 1, 2, 5, 10, 15, 30, 60].find((s) => maxS / s <= 4) ?? 60;
  const top = Math.ceil(maxS / step) * step;
  const ticks: number[] = [];
  for (let t = 0; t <= top + 1e-9; t += step) ticks.push(Math.round(t * 1000));
  return { max: top * 1000, ticks };
}
