import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './core/theme/global.css';
import './core/ui';
import './hub/hub.css';
import { Hub } from './hub/Hub';
import { loadHubState } from './hub/hubState';
import './hub/registry'; // eagerly imports every manifest (and with it every app's storage definition)
import { preloadAll, requestPersistentStorage } from './core/storage';

async function start() {
  // Load hub prefs and every app's data first, so tile stats render synchronously.
  await Promise.all([loadHubState(), preloadAll()]);
  // Requested on first launch, and again on later launches until the browser grants it.
  void requestPersistentStorage();
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Hub />
    </StrictMode>,
  );
}

registerSW({ immediate: true });
void start();
