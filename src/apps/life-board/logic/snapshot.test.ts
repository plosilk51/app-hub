import { sampleData } from '../sample';
import { layoutBoxes, pictureSize, wrap } from './snapshot';

const measure = (t: string) => t.length * 7;
const none = () => ({ done: 0, total: 0, isDone: false });

describe('snapshot layout', () => {
  it('wraps words to the width', () => {
    expect(wrap('Tidy 10 minutes each evening', 100, '', measure)).toEqual(['Tidy 10', 'minutes each', 'evening']);
    expect(wrap('', 100, '', measure)).toEqual(['']);
  });

  it('sizes boxes within the app’s min and max widths, at the item position', () => {
    const items = Object.values(sampleData().items);
    const boxes = layoutBoxes(items, none, measure);
    const goal = boxes.find((b) => b.item.kind === 'goal')!;
    expect(goal.rect.x).toBe(goal.item.x);
    for (const b of boxes) {
      if (b.item.kind === 'goal') expect(b.rect.w).toBeGreaterThanOrEqual(150);
      if (b.item.kind === 'goal') expect(b.rect.w).toBeLessThanOrEqual(220);
      if (b.item.kind === 'step') expect(b.rect.w).toBeLessThanOrEqual(160);
      if (b.item.kind === 'task') expect(b.rect.w).toBeLessThanOrEqual(175);
      expect(b.rect.h).toBeGreaterThan(30);
    }
  });

  it('frames the picture around everything with a margin', () => {
    const items = Object.values(sampleData().items).filter((i) => i.pageId === 'p1');
    const size = pictureSize(layoutBoxes(items, none, measure), 2);
    expect(size.origin).toEqual({ x: -24, y: -4 });
    expect(size.w).toBeGreaterThan(800);
  });
});
