import { sampleData } from '../sample';
import { boardToMarkdown } from './export';

describe('boardToMarkdown', () => {
  it('writes every page as an indented outline with progress, colours and notes', () => {
    const md = boardToMarkdown(sampleData());
    expect(md).toContain('## Health and home\n2 goals · 3 of 7 things done\nColours: Clay = Body · Ochre = Food · Sage = Home · Sky = Rest');
    expect(md).toContain('- Goal: Get healthy (Clay: Body; 3 of 5 done)\n    Notes: Why: more energy, and to enjoy hiking again.');
    expect(md).toContain('  - Box: Sleep better (Sky: Rest; 1 of 2 done)\n    - [ ] Phone out of the bedroom\n    - [x] Same wake-up time daily');
    expect(md).toContain('    Notes: Aim: about **140 g of protein** a day.\n      - Eggs or yoghurt at breakfast');
    expect(md).toContain('## Learn guitar');
  });

  it('writes a shared item in full once and points to it elsewhere', () => {
    const md = boardToMarkdown(sampleData());
    expect(md).toContain('    - Box: Prep meals (Ochre: Food; 1 of 1 done; also under: Calm in the house)');
    expect(md).toContain('  - Box: Prep meals (written out above, under Eat better)');
    expect(md.split('### Layout')[0]!.match(/Make a shopping list/g)).toHaveLength(1);
  });

  it('keeps the layout: rows by position, exact x/y, colours and directed lines', () => {
    const md = boardToMarkdown(sampleData());
    expect(md).toContain('Row 1: Get healthy (Goal, Clay: Body, x 150, y 20)');
    expect(md).toContain('Row 2: Sleep better (Box, Sky: Rest, x 0, y 170) | Eat better (Box, Ochre: Food, x 175, y 170) | Workout (Box, Clay: Body, x 345, y 170)');
    expect(md).toContain('Calm in the house → Prep meals');
    expect(md).not.toContain('{{picture');
    expect(boardToMarkdown(sampleData(), { pictures: true })).toContain('{{picture 1}}');
  });

  it('handles an empty page', () => {
    const d = sampleData();
    d.pages.push({ id: 'p3', name: 'Empty', legend: {} });
    expect(boardToMarkdown(d)).toContain('## Empty\n0 goals · 0 of 0 things done\n\n(empty page)');
  });
});
