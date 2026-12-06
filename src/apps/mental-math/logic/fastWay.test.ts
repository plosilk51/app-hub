import { fastWayMultiply } from './fastWay';

describe('fast way: spec examples', () => {
  it('65² → 6×7 = 42, append 25', () => {
    const f = fastWayMultiply(65, 65);
    expect(f.method).toBe('Squares ending in 5');
    expect(f.steps.join(' ')).toContain('6 × 7 = 42');
    expect(f.result).toBe(4225);
  });
  it('97×94 → 91 | 18 = 9118', () => {
    const f = fastWayMultiply(97, 94);
    expect(f.method).toBe('Near 100');
    expect(f.steps).toContain('91 | 18 = 9118');
    expect(f.result).toBe(9118);
  });
  it('43×47 → 4×5 | 3×7 = 2021', () => {
    const f = fastWayMultiply(43, 47);
    expect(f.method).toBe('Same tens, units sum to 10');
    expect(f.steps).toContain('4 × 5 = 20');
    expect(f.steps).toContain('3 × 7 = 21');
    expect(f.result).toBe(2021);
  });
  it('48×52 = 50² − 2²', () => {
    const f = fastWayMultiply(48, 52);
    expect(f.method).toBe('Difference of squares');
    expect(f.steps).toContain('48 × 52 = 50² − 2²');
    expect(f.result).toBe(2496);
  });
  it('×11 for two-digit numbers (with and without carry)', () => {
    expect(fastWayMultiply(11, 43)).toMatchObject({ method: '×11 trick', result: 473 });
    expect(fastWayMultiply(78, 11)).toMatchObject({ method: '×11 trick', result: 858 });
  });
  it('67×38 = 67×40 − 67×2', () => {
    const f = fastWayMultiply(67, 38);
    expect(f.method).toBe('Round and subtract');
    expect(f.steps).toContain('67 × 40 = 2680');
    expect(f.steps).toContain('67 × 2 = 134');
    expect(f.result).toBe(2546);
  });
  it('otherwise cross multiplication', () => {
    const f = fastWayMultiply(34, 27);
    expect(f.method).toBe('Cross multiplication');
    expect(f.result).toBe(918);
  });
});

describe('fast way: rule priority', () => {
  it('square ending in 5 beats near-100', () => expect(fastWayMultiply(95, 95).method).toBe('Squares ending in 5'));
  it('near-100 beats round-and-subtract', () => expect(fastWayMultiply(99, 98).method).toBe('Near 100'));
  it('near 100 with a 3-digit tail', () => expect(fastWayMultiply(90, 91).result).toBe(8190));
  it('pads the right part', () => expect(fastWayMultiply(99, 98).steps).toContain('97 | 02 = 9702'));
});

describe('fast way: every problem up to 99×99', () => {
  it('computes the right product for all 2..99 × 2..99', () => {
    const wrong: string[] = [];
    for (let x = 2; x <= 99; x++)
      for (let y = 2; y <= 99; y++) {
        const f = fastWayMultiply(x, y);
        if (f.result !== x * y || !f.steps.length) wrong.push(`${x}×${y} (${f.method}) = ${f.result}`);
      }
    expect(wrong).toEqual([]);
  });

  it('the final step always shows the correct product', () => {
    for (let x = 2; x <= 99; x++)
      for (let y = 2; y <= 99; y++) expect(fastWayMultiply(x, y).steps.at(-1)).toContain(String(x * y));
  });
});
