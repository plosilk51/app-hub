import { useMemo, useState } from 'react';
import { playSound } from '../../../core/sound';
import { CheckIcon, ComboBadge, CrossIcon, IconButton, Keypad, useKeyboardKeys, type KeypadKey } from '../../../core/ui';
import type { GameConfig } from '../App';
import { fastWayMultiply } from '../logic/fastWay';
import { getRange } from '../logic/ranges';
import { buildMulSession } from '../logic/selection';
import type { Attempt, Problem } from '../logic/types';
import { capFor, storage } from '../storage';
import { FastWayCard } from './FastWayCard';
import { GameTimer } from './GameTimer';

interface Props {
  config: GameConfig;
  onQuit: () => void;
  onDone: (sessionId: string) => void;
}

interface Miss {
  problem: Problem;
  answer: number | null;
  timedOut: boolean;
}

const MAX_DIGITS = 6;

export function GameScreen({ config, onQuit, onDone }: Props) {
  // Snapshot data once per session: problem selection uses the log as it was at the start.
  const [setup] = useState(() => {
    const { attempts, prefs } = storage.peek();
    const range = getRange(config.rangeId);
    const capMs = capFor(prefs, range.id);
    return {
      capMs,
      sessionId: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      problems: buildMulSession({ range, attempts, capMs }),
    };
  });
  const { problems, capMs, sessionId } = setup;

  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState('');
  const [combo, setCombo] = useState(0);
  const [miss, setMiss] = useState<Miss | null>(null);
  const [flash, setFlash] = useState(0);
  const [startedAt, setStartedAt] = useState(() => performance.now());

  const problem = problems[idx]!;
  const fastWay = useMemo(() => (miss ? fastWayMultiply(miss.problem.a, miss.problem.b) : null), [miss]);

  function record(answer: number | null, correct: boolean, timeMs: number) {
    const attempt: Attempt = {
      mode: 'mul',
      a: problem.a,
      b: problem.b,
      answer,
      correct,
      timeMs: Math.round(timeMs),
      timed: config.timed,
      date: new Date().toISOString(),
      range: config.rangeId,
      session: sessionId,
    };
    // Saved immediately after every answer.
    void storage.update((d) => ({ ...d, attempts: [...d.attempts, attempt] }));
  }

  function next() {
    if (idx + 1 >= problems.length) {
      playSound('complete');
      onDone(sessionId);
      return;
    }
    setIdx(idx + 1);
    setInput('');
    setMiss(null);
    setStartedAt(performance.now());
  }

  function submit() {
    if (miss) return next();
    if (!input) return;
    const timeMs = performance.now() - startedAt;
    const value = Number(input);
    const correct = value === problem.answer;
    record(value, correct, timeMs);
    if (correct) {
      setCombo((c) => c + 1);
      setFlash((f) => f + 1);
      playSound('correct');
      next();
    } else {
      setCombo(0);
      setMiss({ problem, answer: value, timedOut: false });
      playSound('wrong');
    }
  }

  function onTimeout() {
    if (miss) return;
    record(input ? Number(input) : null, false, capMs);
    setCombo(0);
    setMiss({ problem, answer: input ? Number(input) : null, timedOut: true });
    playSound('wrong');
  }

  function onKey(k: KeypadKey) {
    if (k === 'enter') return submit();
    if (miss) return;
    if (k === 'back') return setInput((s) => s.slice(0, -1));
    if (/^[0-9]$/.test(k)) setInput((s) => (s.length >= MAX_DIGITS ? s : s === '0' ? k : s + k));
  }
  useKeyboardKeys(onKey);

  return (
    <div className="mm-game">
      <header className="mm-game__top">
        <IconButton aria-label="Quit session" onClick={onQuit}>
          <CrossIcon />
        </IconButton>
        <div className="mm-game__progress num" aria-label={`Problem ${idx + 1} of ${problems.length}`}>
          {idx + 1} / {problems.length}
        </div>
        <ComboBadge combo={combo} />
      </header>
      <GameTimer startedAt={startedAt} capMs={capMs} timed={config.timed} running={!miss} onTimeout={onTimeout} />

      <main className="mm-game__stage">
        {miss && fastWay ? (
          <div className="mm-miss" role="status">
            <div className="mm-miss__title serif">Not quite{miss.timedOut ? ' · time’s up' : ''}</div>
            <div className="mm-miss__line">
              <div className="mm-miss__problem num">
                {miss.problem.a} × {miss.problem.b}
              </div>
              <div className="mm-miss__answers">
                <span className="mm-miss__mine num" aria-label="Your answer">
                  <CrossIcon size={18} />
                  {miss.answer === null ? <span className="muted">no answer</span> : <s>{miss.answer}</s>}
                </span>
                <span className="mm-miss__right num" aria-label="Correct answer">
                  <CheckIcon size={20} />
                  {miss.problem.answer}
                </span>
              </div>
            </div>
            <FastWayCard way={fastWay} />
            <p className="mm-miss__note muted">This one will come back in your weak spots. Enter for next.</p>
          </div>
        ) : (
          <div className="mm-ask">
            <div className="mm-ask__problem num" aria-live="polite">
              {problem.a} × {problem.b}
            </div>
            <div className="mm-ask__answer num" aria-label="Your answer">
              {input || <span className="mm-ask__placeholder">?</span>}
              {flash > 0 && (
                <span key={flash} className="mm-ask__flash" aria-hidden>
                  <CheckIcon size={28} />
                </span>
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="mm-game__pad">
        <Keypad onKey={onKey} enterDisabled={!miss && !input} />
      </footer>
    </div>
  );
}
