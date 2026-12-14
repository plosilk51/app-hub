import { defineApp } from '../../core/app';
import { bestCombo } from './logic/stats';
import { storage } from './storage';

export default defineApp({
  id: 'mental-math',
  name: 'Mental Math',
  description: 'Multiply, divide, squares, percent and number-memory drills, with a fast-way hint for every miss.',
  kind: 'game',
  icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 5l5 5M10 5l-5 5M14 7.5h6M17 4.5v6M4.5 17h6M14 15h6M14 19h6"/></svg>',
  accentColor: '#B9552F',
  version: '0.4.0',
  getTileStat: () => {
    const { attempts } = storage.peek();
    if (!attempts.length) return 'Not played yet';
    const combo = bestCombo(attempts);
    return combo ? `Best combo ×${combo}` : `${attempts.length} answers`;
  },
  load: () => import('./App'),
});
