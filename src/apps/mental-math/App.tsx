import { useState } from 'react';
import { useHost } from '../../core/app';
import { useStorage } from '../../core/storage';
import { ENGINES, MODES, rangeDef } from './logic/modes';
import { SPRINT_RANGE_ID } from './logic/sprint';
import type { Mode } from './logic/types';
import { CapsScreen } from './screens/CapsScreen';
import { GameScreen } from './screens/GameScreen';
import { HomeScreen } from './screens/HomeScreen';
import { SprintScreen } from './screens/SprintScreen';
import { StatsScreen } from './screens/StatsScreen';
import { SummaryScreen } from './screens/SummaryScreen';
import { storage } from './storage';
import './mm.css';

export interface GameConfig {
  mode: Mode;
  rangeId: string;
  timed: boolean;
  /** One-minute 12×12 sprint instead of a 20-problem session. */
  sprint?: true;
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

const SPRINT: GameConfig = { mode: 'mul', rangeId: SPRINT_RANGE_ID, timed: true, sprint: true };

export default function MentalMathApp() {
  const host = useHost();
  const { ready } = useStorage(storage);
  // Opened from the hub's Continue card → jump straight into a new session with the same settings.
  const [view, setView] = useState<View>(() =>
    isConfig(host.resumeState) ? { name: 'game', config: host.resumeState, key: Date.now() } : { name: 'home' },
  );

  const start = (config: GameConfig) => {
    const label = config.sprint
      ? 'Multiply · 12×12 · 1 minute'
      : `${ENGINES[config.mode].label} · ${rangeDef(config.mode, config.rangeId).label} · ${config.timed ? 'Timed' : 'Untimed'}`;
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
      if (view.config.sprint)
        return (
          <SprintScreen
            key={view.key}
            onQuit={() => setView({ name: 'home' })}
            onDone={(sessionId) => setView({ name: 'summary', config: view.config, sessionId })}
          />
        );
      return (
        <GameScreen
          key={view.key}
          config={view.config}
          onQuit={() => setView({ name: 'home' })}
          onDone={(sessionId) => setView({ name: 'summary', config: view.config, sessionId })}
        />
      );
    case 'summary':
      return <SummaryScreen sessionId={view.sessionId} sprint={view.config.sprint} onAgain={() => start(view.config)} onHome={() => setView({ name: 'home' })} />;
    default:
      return <HomeScreen onExit={host.exit} onStart={start} onSprint={() => start(SPRINT)} onCaps={() => setView({ name: 'caps' })} onStats={() => setView({ name: 'stats' })} />;
  }
}
