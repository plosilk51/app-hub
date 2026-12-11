export type ColorId = 'none' | 'clay' | 'ochre' | 'sage' | 'sky' | 'plum';
export type ItemKind = 'goal' | 'step' | 'task';
export type ThemePref = 'system' | 'light' | 'dark';

export interface Page {
  id: string;
  name: string;
  /** What each colour means on this page, e.g. { clay: 'Body' }. */
  legend: Partial<Record<ColorId, string>>;
}

export interface Item {
  id: string;
  pageId: string;
  title: string;
  kind: ItemKind;
  color: ColorId;
  /** Board coordinates in CSS px. */
  x: number;
  y: number;
  done: boolean;
  notes: string;
  createdAt: string;
}

/** `to` sits under `from`. */
export interface Edge {
  from: string;
  to: string;
}

export interface LifeBoardData {
  pages: Page[];
  currentPageId: string;
  items: Record<string, Item>;
  edges: Edge[];
  prefs: {
    theme: ThemePref;
    /** Google Apps Script web app that writes the board into a Google Doc ('' = not set up). */
    syncUrl: string;
    /** Link to that Google Doc, once the first sync has told us. */
    docUrl: string;
  };
}

export const COLORS: { id: ColorId; name: string; placeholder: string }[] = [
  { id: 'none', name: 'Plain', placeholder: 'Someday' },
  { id: 'clay', name: 'Clay', placeholder: 'Health' },
  { id: 'ochre', name: 'Ochre', placeholder: 'Money' },
  { id: 'sage', name: 'Sage', placeholder: 'Home' },
  { id: 'sky', name: 'Sky', placeholder: 'Work' },
  { id: 'plum', name: 'Plum', placeholder: 'Fun' },
];

export const KINDS: { value: ItemKind; label: string }[] = [
  { value: 'goal', label: 'Goal' },
  { value: 'step', label: 'Box' },
  { value: 'task', label: 'Task' },
];
