import type { Attempt } from './types';

export function median(values: number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((x, y) => x - y);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

/** Local calendar day, YYYY-MM-DD. */
export function dayKey(d: Date | string): string {
  const x = typeof d === 'string' ? new Date(d) : d;
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

/** Median time (ms) of correct answers given today. */
export function medianToday(attempts: Attempt[], now = new Date()): number | null {
  const today = dayKey(now);
  return median(attempts.filter((a) => a.correct && dayKey(a.date) === today).map((a) => a.timeMs));
}

/** Longest run of consecutive correct answers in a list (in order). */
export function longestRun(attempts: Attempt[]): number {
  let best = 0;
  let run = 0;
  for (const a of attempts) {
    run = a.correct ? run + 1 : 0;
    if (run > best) best = run;
  }
  return best;
}

/** Group attempts by session id, preserving order. */
export function bySession(attempts: Attempt[]): Map<string, Attempt[]> {
  const m = new Map<string, Attempt[]>();
  for (const a of attempts) {
    let list = m.get(a.session);
    if (!list) m.set(a.session, (list = []));
    list.push(a);
  }
  return m;
}

/** Best combo ever in 20-problem sessions (combos never span sessions; sprints are longer, so they don't count). */
export function bestCombo(attempts: Attempt[]): number {
  let best = 0;
  for (const list of bySession(attempts.filter((a) => !a.sprint)).values()) best = Math.max(best, longestRun(list));
  return best;
}

/** Consecutive days with at least one attempt, ending today (or yesterday if nothing yet today). */
export function dailyStreak(attempts: Attempt[], now = new Date()): number {
  const days = new Set(attempts.map((a) => dayKey(a.date)));
  const d = new Date(now);
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let streak = 0;
  while (days.has(dayKey(d))) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

export function formatSeconds(ms: number | null): string {
  if (ms === null) return '—';
  const s = ms / 1000;
  return s < 10 ? `${s.toFixed(1)}s` : `${Math.round(s)}s`;
}
