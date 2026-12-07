import { blockStats, bucketFor, cellStats, gridSeenShare, naturalRangeId, GROUPS } from './heatmap';
import { niceAxis, sessionTrend } from './trend';
import type { Attempt } from './types';

const at = (a: number, b: number, correct: boolean, timeMs: number, session = 's', range = '99x99'): Attempt => ({
  mode: 'mul', a, b, answer: 0, correct, timeMs, timed: true, date: '2026-01-01T10:00:00Z', range, session,
});
const caps: Record<string, number> = { '10x10': 3000, '12x12': 4000, '10x50': 6000, '10x99': 8000, '99x99': 25000 };
const capFor = (id: string) => caps[id]!;

describe('heatmap', () => {
  it('uses the smallest range containing a cell for its cap', () => {
    expect(naturalRangeId(7, 8)).toBe('10x10');
    expect(naturalRangeId(11, 12)).toBe('12x12');
    expect(naturalRangeId(45, 7)).toBe('10x50');
    expect(naturalRangeId(7, 88)).toBe('10x99');
    expect(naturalRangeId(34, 56)).toBe('99x99');
  });
  it('buckets by median correct time relative to the cap', () => {
    expect(bucketFor(500, 3000)).toBe(0);
    expect(bucketFor(3000, 3000)).toBe(3);
    expect(bucketFor(3001, 3000)).toBe(4);
    expect(bucketFor(null, 3000)).toBe(4);
  });
  it('merges a×b and b×a and ignores other modes', () => {
    const cells = cellStats([at(7, 8, true, 1000), at(8, 7, true, 2000), { ...at(7, 8, true, 9), mode: 'div' }], capFor);
    expect(cells.get('7x8')).toMatchObject({ attempts: 2, medianMs: 1500, bucket: 1 });
    expect(cells.size).toBe(1);
  });
  it('builds 100 blocks, grey when unseen', () => {
    const blocks = blockStats(cellStats([at(34, 56, true, 2000)], capFor));
    expect(blocks).toHaveLength(100);
    expect(blocks.find((b) => b.row === 3 && b.col === 5)).toMatchObject({ seen: 1, bucket: 0 });
    expect(blocks.find((b) => b.row === 5 && b.col === 3)).toMatchObject({ seen: 1 });
    expect(blocks.find((b) => b.row === 0 && b.col === 0)).toMatchObject({ seen: 0, total: 64, bucket: -1 });
    expect(GROUPS[0]).toEqual([2, 9]);
  });
  it('% of grid seen', () => {
    expect(gridSeenShare(cellStats([at(2, 3, true, 1), at(3, 2, false, 1)], capFor))).toBeCloseTo(1 / 4851);
  });
});

describe('trend', () => {
  it('one point per session in the chosen range', () => {
    const log = [at(2, 3, true, 1000, 'a', '10x10'), at(2, 4, true, 3000, 'a', '10x10'), at(2, 5, true, 500, 'b', '12x12'), at(2, 6, false, 9, 'c', '10x10')];
    const t = sessionTrend(log, 'mul', '10x10');
    expect(t).toHaveLength(1); // session c has no correct answers
    expect(t[0]).toMatchObject({ session: 'a', medianMs: 2000, accuracy: 1 });
  });
  it('nice axis', () => {
    expect(niceAxis(2600)).toEqual({ max: 3000, ticks: [0, 1000, 2000, 3000] });
    expect(niceAxis(19000).max).toBe(20000);
  });
});
