import { migrateMM } from './storage';

describe('mental-math storage migration', () => {
  it('v1 → v3 keeps every attempt and moves rangeId into rangeByMode', () => {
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
      rangeByMode: { mul: '10x99', div: '10x10', sq: 'squares', pct: 'pct-mixed', mem: 'mem-5' },
    });
  });
  it('handles v1 data with missing prefs', () => {
    expect(migrateMM({ attempts: [] }, 1).prefs.rangeByMode.mul).toBe('10x10');
  });
  it('v2 → v3 adds the memory level and keeps everything else', () => {
    const attempts = [
      { mode: 'pct', variant: 'of', a: 35, b: 240, answer: 84, correct: true, timeMs: 4200, timed: true, date: '2026-12-10T08:00:00.000Z', range: 'pct-mixed', session: 'x' },
    ];
    const v2 = {
      attempts,
      prefs: { mode: 'sq', rangeByMode: { mul: '12x12', div: '10x50', sq: 'squares', pct: 'pct-of' }, timed: true, caps: { squares: 8000 } },
    };
    const v3 = migrateMM(v2, 2);
    expect(v3.attempts).toEqual(attempts);
    expect(v3.prefs).toEqual({
      mode: 'sq',
      timed: true,
      caps: { squares: 8000 },
      rangeByMode: { mul: '12x12', div: '10x50', sq: 'squares', pct: 'pct-of', mem: 'mem-5' },
    });
  });
});
