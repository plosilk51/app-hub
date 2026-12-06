import { defineApp } from '../../core/app';
import { storage } from './storage';

/**
 * Copy this folder to src/apps/<your-app-id>/ and change:
 *  - id (must equal the new folder name, kebab-case, never change it later)
 *  - name, description, kind, icon, accentColor, version
 *  - getTileStat (optional, must be cheap and synchronous: use storage.peek())
 * Folders starting with "_" are hidden from the hub, so this template never shows up.
 */
export default defineApp({
  id: '_template',
  name: 'Template',
  description: 'A copyable starter app.',
  kind: 'tool',
  icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>',
  version: '1.0.0',
  getTileStat: () => {
    const { count } = storage.peek();
    return count ? `Tapped ${count}×` : undefined;
  },
  load: () => import('./App'),
});
