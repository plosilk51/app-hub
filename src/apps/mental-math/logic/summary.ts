import { bySession, longestRun, median } from './stats';
import type { Attempt } from './types';

export interface SessionSummary {
  total: number;
  correct: number;
  accuracy: number;
  medianMs: number | null;
  /** Median of the previous session in the same mode and range. */
  prevMedianMs: number | null;
  bestCombo: number;
  /** Best combo across all earlier sessions. */
  recordBefore: number;
  newComboRecord: boolean;
  /** Fastest median of any earlier full session in this mode and range. */
  fastestSession: boolean;
  missed: Attempt[];
}

export function summarizeSession(all: Attempt[], sessionId: string): SessionSummary {
  const sessions = bySession(all);
  const mine = sessions.get(sessionId) ?? [];
  const first = mine[0];
  const earlier = [...sessions.entries()].filter(([id, list]) => id !== sessionId && !list[0]?.sprint).map(([, list]) => list);
  const sameKind = earlier.filter((l) => l[0] && first && l[0].mode === first.mode && l[0].range === first.range);
  const medianOf = (l: Attempt[]) => median(l.filter((a) => a.correct).map((a) => a.timeMs));

  const correct = mine.filter((a) => a.correct).length;
  const medianMs = medianOf(mine);
  const prev = sameKind.at(-1);
  const combo = longestRun(mine);
  const recordBefore = earlier.reduce((m, l) => Math.max(m, longestRun(l)), 0);
  const earlierMedians = sameKind.filter((l) => l.length >= 10).map(medianOf).filter((m): m is number => m !== null);

  return {
    total: mine.length,
    correct,
    accuracy: mine.length ? correct / mine.length : 0,
    medianMs,
    prevMedianMs: prev ? medianOf(prev) : null,
    bestCombo: combo,
    recordBefore,
    newComboRecord: combo > recordBefore && combo > 0,
    fastestSession: medianMs !== null && mine.length >= 10 && earlierMedians.length > 0 && medianMs < Math.min(...earlierMedians),
    missed: mine.filter((a) => !a.correct),
  };
}
