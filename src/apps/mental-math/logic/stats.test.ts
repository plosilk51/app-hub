import { bestCombo, dailyStreak, formatSeconds, median, medianToday } from './stats';
import type { Attempt } from './types';

const at = (date: string, correct = true, session = 's', timeMs = 1000): Attempt => ({
  mode: 'mul', a: 2, b: 3, answer: 6, correct, timeMs, timed: true, date, range: '10x10', session,
});

describe('stats', () => {
  it('median', () => {
    expect(median([])).toBeNull();
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
  });
  it('best combo never spans sessions', () => {
    const log = [at('2026-01-01T10:00', true, 'a'), at('2026-01-01T10:00', true, 'a'), at('2026-01-01T10:00', true, 'b'), at('2026-01-01T10:00', false, 'b')];
    expect(bestCombo(log)).toBe(2);
  });
  it('daily streak counts consecutive days ending today or yesterday', () => {
    const now = new Date('2026-01-05T12:00:00');
    expect(dailyStreak([at('2026-01-03T10:00:00'), at('2026-01-04T10:00:00'), at('2026-01-05T09:00:00')], now)).toBe(3);
    expect(dailyStreak([at('2026-01-03T10:00:00'), at('2026-01-04T10:00:00')], now)).toBe(2);
    expect(dailyStreak([at('2026-01-02T10:00:00')], now)).toBe(0);
  });
  it('median today uses only correct answers from today', () => {
    const now = new Date('2026-01-05T12:00:00');
    const log = [at('2026-01-05T09:00:00', true, 's', 1000), at('2026-01-05T09:00:00', true, 's', 3000), at('2026-01-05T09:00:00', false, 's', 9000), at('2026-01-04T09:00:00', true, 's', 9000)];
    expect(medianToday(log, now)).toBe(2000);
  });
  it('formats seconds', () => {
    expect(formatSeconds(null)).toBe('—');
    expect(formatSeconds(2340)).toBe('2.3s');
    expect(formatSeconds(12600)).toBe('13s');
  });
});
