import { lazy, Suspense, useMemo, type ComponentType, type LazyExoticComponent } from 'react';
import type { AppManifest } from '../core/app';
import { HostContext, type HostApi } from '../core/app';
import { AppErrorBoundary } from './AppErrorBoundary';
import { updateHubState } from './hubState';

const lazyCache = new Map<string, LazyExoticComponent<ComponentType>>();
function lazyApp(app: AppManifest) {
  let c = lazyCache.get(app.id);
  if (!c) {
    c = lazy(app.load);
    lazyCache.set(app.id, c);
  }
  return c;
}

interface Props {
  app: AppManifest;
  resumeState: unknown;
  onExit: () => void;
}

/** Runs one app: code-split, error-isolated, with the HostApi in context. */
export function AppHost({ app, resumeState, onExit }: Props) {
  const AppComponent = lazyApp(app);
  const host = useMemo<HostApi>(
    () => ({
      appId: app.id,
      exit: onExit,
      resumeState,
      setResumePoint: (label, state) => updateHubState({ resume: { appId: app.id, label, state } }),
    }),
    [app.id, onExit, resumeState],
  );
  return (
    <AppErrorBoundary appName={app.name} onExit={onExit} onError={() => lazyCache.delete(app.id)}>
      <HostContext.Provider value={host}>
        <Suspense fallback={<div className="hub-loading" aria-label="Loading" />}>
          {/* eslint-disable-next-line react-hooks/static-components -- cached per app id, stable across renders */}
          <AppComponent />
        </Suspense>
      </HostContext.Provider>
    </AppErrorBoundary>
  );
}
