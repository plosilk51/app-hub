import { summarizeSession } from './summary';
import type { Attempt } from './types';

const at = (session: string, correct: boolean, timeMs: number, range = '10x10'): Attempt => ({
  mode: 'mul', a: 3, b: 4, answer: correct ? 12 : 13, correct, timeMs, timed: true, date: '2026-01-01T10:00:00Z', range, session,
});

describe('session summary', () => {
  const prev = Array.from({ length: 10 }, () => at('s1', true, 2000));
  const cur = [...Array.from({ length: 11 }, () => at('s2', true, 1500)), at('s2', false, 900)];
  const s = summarizeSession([...prev, ...cur], 's2');

  it('computes accuracy, median and combo', () => {
    expect(s.total).toBe(12);
    expect(s.accuracy).toBeCloseTo(11 / 12);
    expect(s.medianMs).toBe(1500);
    expect(s.bestCombo).toBe(11);
  });
  it('compares with the previous session and records', () => {
    expect(s.prevMedianMs).toBe(2000);
    expect(s.recordBefore).toBe(10);
    expect(s.newComboRecord).toBe(true);
    expect(s.fastestSession).toBe(true);
    expect(s.missed).toHaveLength(1);
  });
  it('ignores sessions from other ranges for comparisons', () => {
    const other = summarizeSession([...prev.map((a) => ({ ...a, range: '12x12' })), ...cur], 's2');
    expect(other.prevMedianMs).toBeNull();
    expect(other.fastestSession).toBe(false);
  });
});
