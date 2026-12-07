import { migrateMM } from './storage';

describe('mental-math storage migration', () => {
  it('v1 → v2 keeps every attempt and moves rangeId into rangeByMode', () => {
    const attempts = [
      { mode: 'mul', a: 7, b: 8, answer: 56, correct: true, timeMs: 1200, timed: true, date: '2026-12-06T20:00:00.000Z', range: '10x99', session: 'abc' },
    ];
    const v1 = { attempts, prefs: { mode: 'mul', rangeId: '10x99', timed: false, caps: { '10x99': 9000 } } };
    const v2 = migrateMM(v1, 1);
    expect(v2.attempts).toEqual(attempts);
    expect(v2.prefs).toEqual({
      mode: 'mul',
      timed: false,
      caps: { '10x99': 9000 },
      rangeByMode: { mul: '10x99', div: '10x10', sq: 'squares', pct: 'pct-mixed' },
    });
  });
  it('handles v1 data with missing prefs', () => {
    expect(migrateMM({ attempts: [] }, 1).prefs.rangeByMode.mul).toBe('10x10');
  });
});
