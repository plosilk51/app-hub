import type { Item } from '../types';
import { findByTitle, noteLinks, parseInline, parseNotes } from './notes';

describe('notes', () => {
  it('parses paragraphs, lists, bold and links', () => {
    const blocks = parseNotes('Aim: **140 g** a day.\nMore text\n\n- Eggs\n- See [[Prep meals]]\nAfter');
    expect(blocks).toEqual([
      { t: 'p', children: [{ t: 'text', text: 'Aim: ' }, { t: 'bold', children: [{ t: 'text', text: '140 g' }] }, { t: 'text', text: ' a day. More text' }] },
      { t: 'ul', items: [[{ t: 'text', text: 'Eggs' }], [{ t: 'text', text: 'See ' }, { t: 'link', title: 'Prep meals' }]] },
      { t: 'p', children: [{ t: 'text', text: 'After' }] },
    ]);
  });

  it('keeps HTML as plain text', () => {
    expect(parseInline('<img src=x onerror=alert(1)>')).toEqual([{ t: 'text', text: '<img src=x onerror=alert(1)>' }]);
  });

  it('links inside bold', () => {
    expect(parseInline('**go [[A]]**')).toEqual([{ t: 'bold', children: [{ t: 'text', text: 'go ' }, { t: 'link', title: 'A' }] }]);
  });

  it('collects unique link titles', () => {
    expect(noteLinks('[[A]] and [[ a ]] and [[B]] and [[]]')).toEqual(['A', 'B']);
  });

  it('finds items by title on the same page, ignoring case', () => {
    const mk = (id: string, title: string, pageId: string): Item => ({
      id, pageId, title, kind: 'task', color: 'none', x: 0, y: 0, done: false, notes: '', color2: null, list: [], choice: false, chosen: null, createdAt: '',
    });
    const items = { a: mk('a', 'Prep Meals', 'p1'), b: mk('b', 'Other', 'p2') };
    expect(findByTitle(items, 'p1', 'prep meals')?.id).toBe('a');
    expect(findByTitle(items, 'p1', 'Other')).toBeUndefined();
    expect(findByTitle(items, 'p1', '  ')).toBeUndefined();
  });
});
