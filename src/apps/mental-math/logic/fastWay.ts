/** A step-by-step mental shortcut. `result` is computed from the steps' own arithmetic (tests check it equals a×b). */
export interface FastWay {
  method: string;
  steps: string[];
  result: number;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

/**
 * Pick the first rule that applies:
 * 0. ×10 → append a zero (added so trivial problems get a trivial hint)
 * 1. Squares ending in 5      65² → 6×7 = 42, append 25 → 4225
 * 2. Both 90–99 → near 100     97×94 → 91 | 18 = 9118
 * 3. Same tens, units sum 10   43×47 → 4×5 | 3×7 = 2021
 * 4. Same distance from a round number (≤5 away) → difference of squares  48×52 = 50² − 2²
 * 5. ×11 for two-digit numbers
 * 6. One number ends in 8 or 9 → round and subtract   67×38 = 67×40 − 67×2
 * 7. Otherwise split into tens and ones (cross multiplication for 2-digit × 2-digit)
 */
export function fastWayMultiply(x: number, y: number): FastWay {
  return (
    timesTen(x, y) ??
    squareEnding5(x, y) ??
    near100(x, y) ??
    sameTensUnits10(x, y) ??
    differenceOfSquares(x, y) ??
    times11(x, y) ??
    roundAndSubtract(x, y) ??
    split(x, y)
  );
}

function timesTen(x: number, y: number): FastWay | null {
  if (x !== 10 && y !== 10) return null;
  const o = x === 10 ? y : x;
  const result = Number(`${o}0`);
  return { method: 'Times 10', steps: [`${o} × 10 → add a zero`, `= ${result}`], result };
}

function squareEnding5(x: number, y: number): FastWay | null {
  if (x !== y || x < 15 || x % 10 !== 5) return null;
  const t = Math.floor(x / 10);
  const left = t * (t + 1);
  const result = Number(`${left}25`);
  return {
    method: 'Squares ending in 5',
    steps: [`Tens digit ${t}: ${t} × ${t + 1} = ${left}`, `Append 25 → ${result}`],
    result,
  };
}

function near100(x: number, y: number): FastWay | null {
  if (x < 90 || x > 99 || y < 90 || y > 99) return null;
  const dx = 100 - x;
  const dy = 100 - y;
  const left = x - dy;
  const right = dx * dy;
  const result = left * 100 + right;
  const join = right < 100 ? `${left} | ${pad2(right)} = ${result}` : `${left}00 + ${right} = ${result}`;
  return {
    method: 'Near 100',
    steps: [`${x} is ${dx} below 100, ${y} is ${dy} below 100`, `${x} − ${dy} = ${left}`, `${dx} × ${dy} = ${pad2(right)}`, join],
    result,
  };
}

function sameTensUnits10(x: number, y: number): FastWay | null {
  const t = Math.floor(x / 10);
  const ux = x % 10;
  const uy = y % 10;
  if (t < 1 || t !== Math.floor(y / 10) || x > 99 || y > 99 || ux + uy !== 10) return null;
  const left = t * (t + 1);
  const right = ux * uy;
  const result = left * 100 + right;
  return {
    method: 'Same tens, units sum to 10',
    steps: [`Both start with ${t}; ${ux} + ${uy} = 10`, `${t} × ${t + 1} = ${left}`, `${ux} × ${uy} = ${pad2(right)}`, `${left} | ${pad2(right)} = ${result}`],
    result,
  };
}

function differenceOfSquares(x: number, y: number): FastWay | null {
  if (x === y || (x + y) % 2 !== 0) return null;
  const m = (x + y) / 2;
  const d = Math.abs(x - m);
  if (m % 10 !== 0 || d > 5) return null;
  const result = m * m - d * d;
  return {
    method: 'Difference of squares',
    steps: [`${x} and ${y} are both ${d} away from ${m}`, `${x} × ${y} = ${m}² − ${d}²`, `${m}² = ${m * m}, ${d}² = ${d * d}`, `${m * m} − ${d * d} = ${result}`],
    result,
  };
}

function times11(x: number, y: number): FastWay | null {
  if (x !== 11 && y !== 11) return null;
  const o = x === 11 ? y : x;
  if (o < 10 || o > 99) return null;
  const t = Math.floor(o / 10);
  const u = o % 10;
  const s = t + u;
  const result = t * 100 + s * 10 + u;
  const steps =
    s < 10
      ? [`Split ${o} into ${t} _ ${u}`, `Middle digit: ${t} + ${u} = ${s}`, `→ ${result}`]
      : [`Split ${o} into ${t} _ ${u}`, `Middle: ${t} + ${u} = ${s}, carry the 1`, `${t + 1} | ${s - 10} | ${u} → ${result}`];
  return { method: '×11 trick', steps, result };
}

function roundAndSubtract(x: number, y: number): FastWay | null {
  const ends = (n: number) => n % 10 === 8 || n % 10 === 9;
  if (!ends(x) && !ends(y)) return null;
  // Prefer the number ending in 9 (smaller correction), then the larger number.
  const candidates = [x, y].filter(ends).sort((p, q) => (q % 10) - (p % 10) || q - p);
  const n = candidates[0]!;
  const o = n === x ? y : x;
  const r = n + (10 - (n % 10));
  const k = r - n;
  const big = o * r;
  const small = o * k;
  const result = big - small;
  return {
    method: 'Round and subtract',
    steps: [`Round ${n} up to ${r} (${k} too many)`, `${o} × ${r} = ${big}`, `${o} × ${k} = ${small}`, `${big} − ${small} = ${result}`],
    result,
  };
}

function split(x: number, y: number): FastWay {
  if (x >= 10 && y >= 10) {
    const [t1, u1, t2, u2] = [Math.floor(x / 10), x % 10, Math.floor(y / 10), y % 10];
    const tens = t1 * t2 * 100;
    const cross = (t1 * u2 + u1 * t2) * 10;
    const ones = u1 * u2;
    const result = tens + cross + ones;
    return {
      method: 'Cross multiplication',
      steps: [
        `Tens: ${t1} × ${t2} = ${t1 * t2} → ${tens}`,
        `Cross: ${t1} × ${u2} + ${u1} × ${t2} = ${t1 * u2 + u1 * t2} → ${cross}`,
        `Ones: ${u1} × ${u2} = ${ones}`,
        `${tens} + ${cross} + ${ones} = ${result}`,
      ],
      result,
    };
  }
  const s = Math.min(x, y);
  const o = Math.max(x, y);
  if (o >= 10) {
    const t = Math.floor(o / 10) * 10;
    const u = o % 10;
    const result = s * t + s * u;
    return {
      method: 'Split into tens and ones',
      steps: u
        ? [`${o} = ${t} + ${u}`, `${s} × ${t} = ${s * t}`, `${s} × ${u} = ${s * u}`, `${s * t} + ${s * u} = ${result}`]
        : [`${s} × ${t / 10} = ${(s * t) / 10}, add a zero`, `= ${result}`],
      result,
    };
  }
  if (o > 5) {
    const result = s * 5 + s * (o - 5);
    return {
      method: 'Split into 5 + rest',
      steps: [`${o} = 5 + ${o - 5}`, `${s} × 5 = ${s * 5}`, `${s} × ${o - 5} = ${s * (o - 5)}`, `${s * 5} + ${s * (o - 5)} = ${result}`],
      result,
    };
  }
  const result = s * o;
  return { method: 'Times table', steps: [`${s} × ${o} = ${result}`], result };
}
