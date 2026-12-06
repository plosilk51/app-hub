import { createContext, useContext } from 'react';

/** What the hub provides to the running app. Read it with useHost(). */
export interface HostApi {
  appId: string;
  /** Go back to the hub home. */
  exit: () => void;
  /**
   * Remember what the user is doing so the hub "Continue" card can resume it.
   * `label` is shown on the card (e.g. "Multiply · 10×99 · Timed"); `state` is handed back
   * as `resumeState` when the user taps Continue. Keep `state` small and JSON-serialisable.
   */
  setResumePoint: (label: string, state?: unknown) => void;
  /** The `state` from setResumePoint when opened from the Continue card, otherwise undefined. */
  resumeState: unknown;
}

export const HostContext = createContext<HostApi | null>(null);

export function useHost(): HostApi {
  const host = useContext(HostContext);
  if (!host) throw new Error('useHost() must be used inside an app rendered by the hub');
  return host;
}
