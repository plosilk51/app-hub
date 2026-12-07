import { useState } from 'react';
import { useHost } from '../../core/app';
import { useStorage } from '../../core/storage';
import { ENGINES, MODES, rangeDef } from './logic/modes';
import type { Mode } from './logic/types';
import { CapsScreen } from './screens/CapsScreen';
import { GameScreen } from './screens/GameScreen';
import { HomeScreen } from './screens/HomeScreen';
import { StatsScreen } from './screens/StatsScreen';
import { SummaryScreen } from './screens/SummaryScreen';
import { storage } from './storage';
import './mm.css';

export interface GameConfig {
  mode: Mode;
  rangeId: string;
  timed: boolean;
}

type View =
  | { name: 'home' }
  | { name: 'caps' }
  | { name: 'stats' }
  | { name: 'game'; config: GameConfig; key: number }
  | { name: 'summary'; config: GameConfig; sessionId: string };

function isConfig(x: unknown): x is GameConfig {
  const c = x as Partial<GameConfig> | null;
  return !!c && MODES.includes(c.mode as Mode) && typeof c.rangeId === 'string' && typeof c.timed === 'boolean';
}

export default function MentalMathApp() {
  const host = useHost();
  const { ready } = useStorage(storage);
  // Opened from the hub's Continue card → jump straight into a new session with the same settings.
  const [view, setView] = useState<View>(() =>
    isConfig(host.resumeState) ? { name: 'game', config: host.resumeState, key: Date.now() } : { name: 'home' },
  );

  const start = (config: GameConfig) => {
    const label = `${ENGINES[config.mode].label} · ${rangeDef(config.mode, config.rangeId).label} · ${config.timed ? 'Timed' : 'Untimed'}`;
    host.setResumePoint(label, config);
    setView({ name: 'game', config, key: Date.now() });
  };

  if (!ready) return <div className="mm-loading" />;

  switch (view.name) {
    case 'stats':
      return <StatsScreen onBack={() => setView({ name: 'home' })} />;
    case 'caps':
      return <CapsScreen onBack={() => setView({ name: 'home' })} />;
    case 'game':
      return (
        <GameScreen
          key={view.key}
          config={view.config}
          onQuit={() => setView({ name: 'home' })}
          onDone={(sessionId) => setView({ name: 'summary', config: view.config, sessionId })}
        />
      );
    case 'summary':
      return <SummaryScreen sessionId={view.sessionId} onAgain={() => start(view.config)} onHome={() => setView({ name: 'home' })} />;
    default:
      return <HomeScreen onExit={host.exit} onStart={start} onCaps={() => setView({ name: 'caps' })} onStats={() => setView({ name: 'stats' })} />;
  }
}
