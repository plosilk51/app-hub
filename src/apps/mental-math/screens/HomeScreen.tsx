import { useMemo } from 'react';
import { useStorage } from '../../../core/storage';
import { Button, IconButton, Meter, SegmentedControl, Screen, StatTile } from '../../../core/ui';
import type { GameConfig } from '../App';
import { latestByCell } from '../logic/history';
import { mastery } from '../logic/mastery';
import { MUL_RANGES } from '../logic/ranges';
import { bestCombo, dailyStreak, formatSeconds, medianToday } from '../logic/stats';
import type { Mode } from '../logic/types';
import { capFor, storage } from '../storage';

const MODES: { mode: Mode; symbol: string; label: string; ready: boolean }[] = [
  { mode: 'mul', symbol: '×', label: 'Multiply', ready: true },
  { mode: 'pct', symbol: '%', label: 'Percent', ready: false },
  { mode: 'div', symbol: '÷', label: 'Divide', ready: false },
  { mode: 'sq', symbol: 'x²', label: 'Squares', ready: false },
];

interface Props {
  onExit: () => void;
  onStart: (c: GameConfig) => void;
  onCaps: () => void;
  onStats: () => void;
}

export function HomeScreen({ onExit, onStart, onCaps, onStats }: Props) {
  const { data, update } = useStorage(storage);
  const { attempts, prefs } = data;

  const stats = useMemo(() => {
    const latest = latestByCell(attempts);
    return {
      median: medianToday(attempts),
      combo: bestCombo(attempts),
      streak: dailyStreak(attempts),
      mastery: Object.fromEntries(MUL_RANGES.map((r) => [r.id, mastery(r, attempts, capFor(prefs, r.id), latest)])),
    };
  }, [attempts, prefs]);

  const setPrefs = (patch: Partial<typeof prefs>) => void update((d) => ({ ...d, prefs: { ...d.prefs, ...patch } }));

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
        <Button block onClick={() => onStart({ mode: 'mul', rangeId: prefs.rangeId, timed: prefs.timed })}>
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

        <div className="mm-modes" role="radiogroup" aria-label="Mode">
          {MODES.map((m) => (
            <button
              key={m.mode}
              type="button"
              role="radio"
              aria-checked={prefs.mode === m.mode}
              disabled={!m.ready}
              className={`mm-mode ${prefs.mode === m.mode ? 'is-active' : ''}`}
              onClick={() => setPrefs({ mode: m.mode })}
            >
              <span className="mm-mode__sym num">{m.symbol}</span>
              <span className="mm-mode__label">{m.ready ? m.label : 'Soon'}</span>
            </button>
          ))}
        </div>

        <div className="mm-ranges" role="radiogroup" aria-label="Range">
          {MUL_RANGES.map((r) => {
            const pct = Math.round(stats.mastery[r.id]! * 100);
            const active = prefs.rangeId === r.id;
            return (
              <button
                key={r.id}
                type="button"
                role="radio"
                aria-checked={active}
                className={`mm-range ${active ? 'is-active' : ''}`}
                onClick={() => setPrefs({ rangeId: r.id })}
              >
                <span className="mm-range__label num">{r.label}</span>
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
          Time limits · {formatSeconds(capFor(prefs, prefs.rangeId))} for {MUL_RANGES.find((r) => r.id === prefs.rangeId)?.label}
        </button>
      </div>
    </Screen>
  );
}
