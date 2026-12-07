import { childPosition, clampZoom, edgePath, fitView, focusView, toWorld, zoomAt } from './layout';

describe('layout', () => {
  it('draws a vertical curve from bottom-centre to top-centre', () => {
    expect(edgePath({ x: 0, y: 0, w: 100, h: 40 }, { x: 0, y: 140, w: 100, h: 40 })).toBe('M50 40C50 90 50 90 50 140');
  });

  it('draws side to side when the child is mostly beside the parent', () => {
    expect(edgePath({ x: 0, y: 0, w: 100, h: 40 }, { x: 300, y: 20, w: 100, h: 40 })).toBe('M100 20C200 20 200 40 300 40');
    // child to the left: from the parent's left edge to the child's right edge
    expect(edgePath({ x: 300, y: 0, w: 100, h: 40 }, { x: 0, y: 0, w: 100, h: 40 })).toBe('M300 20C200 20 200 20 100 20');
  });

  it('draws upward when the child sits above', () => {
    expect(edgePath({ x: 0, y: 200, w: 100, h: 40 }, { x: 0, y: 0, w: 100, h: 40 })).toBe('M50 200C50 120 50 120 50 40');
  });

  it('places children about 60px under the parent, spread sideways', () => {
    const p = { x: 100, y: 100, w: 120, h: 50 };
    expect(childPosition(p, 0)).toEqual({ x: -10, y: 210 });
    expect(childPosition(p, 1)).toEqual({ x: 120, y: 210 });
    expect(childPosition(p, 2)).toEqual({ x: 250, y: 210 });
    expect(childPosition(p, 3)).toEqual({ x: -10, y: 270 });
  });

  it('fits within 0.4–1.2 and centres horizontally', () => {
    const small = fitView([{ x: 0, y: 0, w: 100, h: 50 }], { w: 390, h: 700 });
    expect(small.k).toBe(1.2);
    expect(small.tx).toBeCloseTo((390 - 120) / 2);
    const big = fitView([{ x: 0, y: 0, w: 5000, h: 5000 }], { w: 390, h: 700 });
    expect(big.k).toBe(0.4);
    const mid = fitView([{ x: 0, y: 0, w: 724, h: 100 }], { w: 390, h: 700 });
    expect(mid.k).toBeCloseTo(0.5);
    expect(mid.ty).toBeGreaterThanOrEqual(54);
    expect(fitView([], { w: 390, h: 700 }).k).toBe(1);
  });

  it('zooms around a fixed point and clamps', () => {
    const v = { k: 1, tx: 0, ty: 0 };
    const z = zoomAt(v, 100, 100, 2);
    expect(toWorld(z, { x: 100, y: 100 })).toEqual({ x: 100, y: 100 });
    expect(zoomAt(v, 0, 0, 10).k).toBe(2.5);
    expect(clampZoom(0.1)).toBe(0.3);
  });

  it('focuses an item in the visible band, zooming to at least 0.85', () => {
    const f = focusView({ k: 0.5, tx: 0, ty: 0 }, { x: 100, y: 100, w: 100, h: 50 }, 400, 300);
    expect(f.k).toBe(0.85);
    expect(f.tx + 150 * 0.85).toBeCloseTo(200);
    expect(f.ty + 125 * 0.85).toBeCloseTo(150);
    expect(focusView({ k: 2, tx: 0, ty: 0 }, { x: 0, y: 0, w: 10, h: 10 }, 400, 300).k).toBe(2);
  });
});
