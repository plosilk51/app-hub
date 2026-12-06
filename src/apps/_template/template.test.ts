import { migrateTemplate } from './storage';

describe('_template storage migration', () => {
  it('upgrades v1 data without losing the count', () => {
    expect(migrateTemplate({ count: 7 }, 1)).toEqual({ count: 7, lastTapAt: null });
  });
});
