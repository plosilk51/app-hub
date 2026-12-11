import { defineApp } from '../../core/app';
import { pageSummary } from './logic/graph';
import { storage } from './storage';

export default defineApp({
  id: 'life-board',
  name: 'Life Board',
  description: 'Goals, steps and tasks on a board, joined by lines.',
  kind: 'tool',
  icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="3" width="8" height="5" rx="1.5"/><rect x="2.5" y="16" width="7" height="5" rx="1.5"/><rect x="14.5" y="16" width="7" height="5" rx="1.5"/><path d="M12 8v3.5M6 16v-1.5a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3V16"/></svg>',
  accentColor: '#B9552F',
  version: '0.2.1',
  getTileStat: () => {
    const d = storage.peek();
    if (!d || !d.items || !Array.isArray(d.edges)) return undefined;
    const s = pageSummary(d.items, d.edges, d.currentPageId);
    return s.total ? `${s.done} of ${s.total} done` : undefined;
  },
  load: () => import('./App'),
});
