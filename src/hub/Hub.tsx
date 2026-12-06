import { useCallback, useState } from 'react';
import { AppHost } from './AppHost';
import { HomeScreen } from './HomeScreen';
import { SettingsScreen } from './SettingsScreen';
import { getHubState } from './hubState';
import { getApp } from './registry';
import { goHome, navigate, useRoute } from './router';
import { Button, Screen } from '../core/ui';

export function Hub() {
  const route = useRoute();
  // State handed to the app when opened from the Continue card (cleared on a normal open).
  const [resume, setResume] = useState<{ appId: string; state: unknown } | null>(null);

  const onContinue = useCallback(() => {
    const r = getHubState().resume;
    if (!r) return;
    setResume({ appId: r.appId, state: r.state });
    navigate(`#/app/${r.appId}`);
  }, []);

  const onExit = useCallback(() => {
    setResume(null);
    goHome();
  }, []);

  if (route.name === 'settings') return <SettingsScreen />;
  if (route.name === 'app') {
    const app = getApp(route.id);
    if (!app) {
      return (
        <Screen onBack={onExit} title="Not found">
          <p>That app isn’t installed.</p>
          <Button onClick={onExit}>Back to hub</Button>
        </Screen>
      );
    }
    const resumeState = resume?.appId === app.id ? resume.state : undefined;
    return <AppHost key={app.id} app={app} resumeState={resumeState} onExit={onExit} />;
  }
  return <HomeScreen onContinue={onContinue} />;
}
