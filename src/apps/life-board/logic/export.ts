import { COLORS, type Item, type LifeBoardData, type Page } from '../types';
import { buildGraph, children, isActiveEdge, isDone, isOpenChoice, pageSummary, parents, progress, setAside, summaryText, type Graph } from './graph';

/**
 * The whole board as plain Markdown-style text, for Claude (and people) to read outside the app.
 * Each page is a tree from its top items. An item under several parents is written in full under the first one,
 * with "also under …", and as a short pointer under the others.
 */
export function boardToMarkdown(d: LifeBoardData, opts: { pictures?: boolean } = {}): string {
  const g = buildGraph(d.edges, d.items);
  const out: string[] = [
    '# Life Board',
    'A read-only copy of the Life Board app. Change things in the app, not here.',
    'Goal = a big goal. Box = a step toward it. Task = a checkbox: [x] done, [ ] not done. List = a checklist of rows.',
    'Either/or = only one of the things under it is picked; the others are set aside and do not count.',
    'An item with two colours (e.g. "Clay: Body + Sage: Home") belongs to both meanings, shown half and half.',
    'Indented items sit under the item above them. One item can sit under several others.',
    'Where things sit on the board matters: each page also has a picture, a row-by-row layout and its lines.',
  ];
  d.pages.forEach((page, i) => {
    out.push('', ...pageLines(d, g, page, opts.pictures ? i : -1));
  });
  return out.join('\n') + '\n';
}

const byPosition = (a: Item, b: Item) => a.y - b.y || a.x - b.x;
const byColumn = (a: Item, b: Item) => a.x - b.x || a.y - b.y;

function oneColour(page: Page, c: Item['color']): string {
  const name = COLORS.find((x) => x.id === c)?.name ?? c;
  const meaning = page.legend[c]?.trim();
  return meaning ? `${name}: ${meaning}` : name;
}

function colourLabel(page: Page, it: Item): string {
  if (it.color2) return `${oneColour(page, it.color)} + ${oneColour(page, it.color2)}`;
  if (it.color === 'none') return '';
  return oneColour(page, it.color);
}

function pageLines(d: LifeBoardData, g: Graph, page: Page, picture: number): string[] {
  const items = Object.values(d.items).filter((it) => it.pageId === page.id);
  const aside = setAside(g, d.items);
  const lines = [`## ${page.name}`, summaryText(pageSummary(d.items, d.edges, page.id))];
  const legend = COLORS.filter((c) => page.legend[c.id]?.trim()).map((c) => `${c.name} = ${page.legend[c.id]?.trim()}`);
  if (legend.length) lines.push(`Colours: ${legend.join(' · ')}`);
  if (!items.length) {
    lines.push('', '(empty page)');
    return lines;
  }
  if (picture >= 0) lines.push('', `{{picture ${picture}}}`);
  lines.push('', '### What sits under what');

  const written = new Map<string, string>(); // id → title of the parent it was first written under ('' at top)
  const walk = (it: Item, depth: number, via: string) => {
    const pad = '  '.repeat(depth);
    if (written.has(it.id)) {
      const where = written.get(it.id);
      lines.push(`${pad}- ${label(it)}: ${it.title} (written out above${where ? `, under ${where}` : ''})`);
      return;
    }
    written.set(it.id, via);
    const bits: string[] = [];
    const colour = colourLabel(page, it);
    if (colour) bits.push(colour);
    const p = progress(g, d.items, it.id);
    if (it.choice && children(g, it.id).length) {
      const picked = isOpenChoice(g, d.items, it.id) ? undefined : d.items[it.chosen ?? ''];
      bits.push(picked ? `either/or, picked: ${picked.title}` : 'either/or, nothing picked yet');
    }
    if (aside.has(it.id)) bits.push('not picked');
    if (p.total) bits.push(`${p.done} of ${p.total} done`);
    else if (it.kind !== 'task' && it.done) bits.push('done');
    const others = parents(g, it.id)
      .filter((pid) => d.items[pid] && d.items[pid]?.title !== via)
      .map((pid) => d.items[pid]?.title);
    if (via && others.length) bits.push(`also under: ${others.join(', ')}`);
    const head =
      it.kind === 'task'
        ? `${pad}- [${isDone(g, d.items, it.id) ? 'x' : ' '}] ${it.title}`
        : `${pad}- ${label(it)}: ${it.title}`;
    lines.push(bits.length ? `${head} (${bits.join('; ')})` : head);
    const notes = it.notes.trim();
    if (notes) {
      const [first, ...rest] = notes.split(/\r?\n/);
      lines.push(`${pad}    Notes: ${first}`);
      for (const l of rest) lines.push(`${pad}    ${l}`);
    }
    if (it.kind === 'list') for (const r of it.list) lines.push(`${pad}    - [${r.done ? 'x' : ' '}] ${r.text}`);
    const kids = children(g, it.id)
      .map((id) => d.items[id])
      .filter((k): k is Item => Boolean(k))
      .sort(byColumn);
    for (const k of kids) walk(k, depth + 1, it.title);
  };

  const roots = items.filter((it) => parents(g, it.id).length === 0).sort(byPosition);
  for (const r of roots) walk(r, 0, '');
  // Anything not reached (only possible with bad stored data) is still listed.
  for (const it of items.sort(byPosition)) if (!written.has(it.id)) walk(it, 0, '');

  lines.push('', '### Layout on the board', 'Top to bottom, row by row; left to right within a row. x grows to the right, y grows down (px).');
  layoutRows(items).forEach((row, i) => {
    const cells = row.map((it) => `${it.title} (${label(it)}${it.color === 'none' ? '' : `, ${colourLabel(page, it)}`}, x ${Math.round(it.x)}, y ${Math.round(it.y)})`);
    lines.push(`Row ${i + 1}: ${cells.join(' | ')}`);
  });

  const pageEdges = d.edges.filter((e) => d.items[e.from]?.pageId === page.id && d.items[e.to]?.pageId === page.id);
  if (pageEdges.length) {
    lines.push('', '### Lines', 'Each line joins two items; the second one sits under the first.');
    for (const e of pageEdges) {
      const tag = d.items[e.from]?.choice ? (isActiveEdge(g, d.items, e.from, e.to) ? ' (either/or option)' : ' (either/or option, not picked)') : '';
      lines.push(`${d.items[e.from]?.title} → ${d.items[e.to]?.title}${tag}`);
    }
  }
  return lines;
}

/** Groups items into visual rows: a new row starts when an item is more than 45px below the row's first item. */
export function layoutRows(items: readonly Item[]): Item[][] {
  const rows: Item[][] = [];
  let top = -Infinity;
  for (const it of [...items].sort((a, b) => a.y - b.y || a.x - b.x)) {
    if (it.y - top > 45 || !rows.length) {
      rows.push([]);
      top = it.y;
    }
    rows[rows.length - 1]?.push(it);
  }
  return rows.map((r) => r.sort((a, b) => a.x - b.x));
}

const label = (it: Item) => (it.kind === 'goal' ? 'Goal' : it.kind === 'step' ? 'Box' : it.kind === 'list' ? 'List' : 'Task');
