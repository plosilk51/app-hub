import { useMemo } from 'react';
import { useStorage } from '../../../core/storage';
import { Button, IconButton, Meter, SegmentedControl, Screen, StatTile } from '../../../core/ui';
import type { GameConfig } from '../App';
import { ENGINES, MODES, rangeDef } from '../logic/modes';
import { masteryOf } from '../logic/modes/pool';
import { bestSprint } from '../logic/sprint';
import { bestCombo, dailyStreak, formatSeconds, medianToday } from '../logic/stats';
import type { Mode } from '../logic/types';
import { capFor, storage } from '../storage';

interface Props {
  onExit: () => void;
  onStart: (c: GameConfig) => void;
  onSprint: () => void;
  onCaps: () => void;
  onStats: () => void;
}

export function HomeScreen({ onExit, onStart, onSprint, onCaps, onStats }: Props) {
  const { data, update } = useStorage(storage);
  const { attempts, prefs } = data;
  const engine = ENGINES[prefs.mode];
  const rangeId = rangeDef(prefs.mode, prefs.rangeByMode[prefs.mode]).id;

  const stats = useMemo(
    () => ({
      median: medianToday(attempts),
      combo: bestCombo(attempts),
      sprint: bestSprint(attempts),
      streak: dailyStreak(attempts),
      mastery: Object.fromEntries(engine.ranges.map((r) => [r.id, masteryOf(engine.pool(r.id), attempts, capFor(prefs, r.capKey))])),
    }),
    [attempts, prefs, engine],
  );

  const setPrefs = (patch: Partial<typeof prefs>) => void update((d) => ({ ...d, prefs: { ...d.prefs, ...patch } }));
  const setMode = (mode: Mode) => setPrefs({ mode });
  const setRange = (id: string) => setPrefs({ rangeByMode: { ...prefs.rangeByMode, [prefs.mode]: id } });

  return (
    <Screen
      onBack={onExit}
      backLabel="Back to hub"
      title="Mental Math"
      right={
        <IconButton aria-label="Stats" onClick={onStats}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M5 20V11M12 20V4M19 20v-6" />
          </svg>
        </IconButton>
      }
      footer={
        <Button block onClick={() => onStart({ mode: prefs.mode, rangeId, timed: prefs.timed })}>
          Start · 20 problems
        </Button>
      }
    >
      <div className="mm-home">
        <div className="mm-tiles">
          <StatTile label="Median today" value={formatSeconds(stats.median)} />
          <StatTile label="Best combo" value={`×${stats.combo}`} />
          <StatTile label="Day streak" value={stats.streak} />
        </div>

        <button type="button" className="mm-sprint" onClick={onSprint}>
          <span className="mm-sprint__text">
            <span className="mm-sprint__title serif">One minute · 12×12</span>
            <span className="muted">As many as you can in 60 seconds</span>
          </span>
          <span className="mm-sprint__best">
            <span className="mm-sprint__num num">{stats.sprint ?? '—'}</span>
            <span className="muted">Best</span>
          </span>
        </button>

        <div className="mm-modes" role="radiogroup" aria-label="Mode">
          {MODES.map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={prefs.mode === m}
              className={`mm-mode ${prefs.mode === m ? 'is-active' : ''}`}
              onClick={() => setMode(m)}
            >
              <span className="mm-mode__sym num">{ENGINES[m].symbol}</span>
              <span className="mm-mode__label">{ENGINES[m].label}</span>
            </button>
          ))}
        </div>

        <div className="mm-ranges" role="radiogroup" aria-label="Range">
          {engine.ranges.map((r) => {
            const pct = Math.round(stats.mastery[r.id]! * 100);
            const active = rangeId === r.id;
            return (
              <button key={r.id} type="button" role="radio" aria-checked={active} className={`mm-range ${active ? 'is-active' : ''}`} onClick={() => setRange(r.id)}>
                <span className="mm-range__label num">
                  {r.label}
                  {r.hint && <span className="mm-range__hint">{r.hint}</span>}
                </span>
                <span className="mm-range__meter">
                  <Meter value={pct / 100} label={`${r.label} mastery`} />
                </span>
                <span className="mm-range__pct num">{pct}%</span>
              </button>
            );
          })}
        </div>

        <SegmentedControl
          label="Timer"
          value={prefs.timed ? 'timed' : 'untimed'}
          onChange={(v) => setPrefs({ timed: v === 'timed' })}
          options={[
            { value: 'timed', label: 'Timed' },
            { value: 'untimed', label: 'Untimed' },
          ]}
        />
        <button type="button" className="mm-link" onClick={onCaps}>
          Time limits · {formatSeconds(capFor(prefs, rangeDef(prefs.mode, rangeId).capKey))} {engine.answerIsPrompt ? 'to type it' : 'per problem'}
        </button>
      </div>
    </Screen>
  );
}
