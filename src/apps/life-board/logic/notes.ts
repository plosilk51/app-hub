import type { Item } from '../types';

/** A tiny Markdown subset: "- " lists, **bold**, paragraphs and [[Item title]] links. Parsed to data, never HTML. */
export type Inline =
  | { t: 'text'; text: string }
  | { t: 'bold'; children: Inline[] }
  | { t: 'link'; title: string };

export type Block = { t: 'p'; children: Inline[] } | { t: 'ul'; items: Inline[][] };

const INLINE = /\*\*(.+?)\*\*|\[\[(.+?)\]\]/g;

export function parseInline(src: string, allowBold = true): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  for (const m of src.matchAll(INLINE)) {
    const idx = m.index ?? 0;
    if (m[1] !== undefined && !allowBold) continue;
    if (idx > last) out.push({ t: 'text', text: src.slice(last, idx) });
    if (m[1] !== undefined) out.push({ t: 'bold', children: parseInline(m[1], false) });
    else out.push({ t: 'link', title: (m[2] ?? '').trim() });
    last = idx + m[0].length;
  }
  if (last < src.length) out.push({ t: 'text', text: src.slice(last) });
  return out;
}

export function parseNotes(src: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  let list: Inline[][] | null = null;
  const flush = () => {
    if (para.length) blocks.push({ t: 'p', children: parseInline(para.join(' ')) });
    para = [];
  };
  for (const raw of src.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trimEnd();
    if (/^\s*- /.test(line)) {
      flush();
      if (!list) {
        list = [];
        blocks.push({ t: 'ul', items: list });
      }
      list.push(parseInline(line.replace(/^\s*- /, '')));
    } else {
      list = null;
      if (!line.trim()) flush();
      else para.push(line.trim());
    }
  }
  flush();
  return blocks;
}

/** Titles named in [[…]] links, in order, without duplicates (case-insensitive). */
export function noteLinks(src: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of src.matchAll(/\[\[(.+?)\]\]/g)) {
    const title = (m[1] ?? '').trim();
    const key = title.toLowerCase();
    if (!title || seen.has(key)) continue;
    seen.add(key);
    out.push(title);
  }
  return out;
}

/** The item on `pageId` whose title matches, ignoring case and surrounding spaces. */
export function findByTitle(items: Record<string, Item>, pageId: string, title: string): Item | undefined {
  const key = title.trim().toLowerCase();
  if (!key) return undefined;
  return Object.values(items).find((it) => it.pageId === pageId && it.title.trim().toLowerCase() === key);
}
