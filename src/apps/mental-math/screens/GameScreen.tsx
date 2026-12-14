import { useMemo, useState, type CSSProperties } from 'react';
import { playSound } from '../../../core/sound';
import { Button, CheckIcon, ComboBadge, CrossIcon, IconButton, Keypad, ReturnIcon, useKeyboardKeys, type KeypadKey } from '../../../core/ui';
import type { GameConfig } from '../App';
import { ENGINES, rangeDef } from '../logic/modes';
import { buildSession } from '../logic/modes/pool';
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

const MAX_CHARS = 8;

/** Memory modes go look → wait → answer; every other mode is always 'answer'. */
type Phase = 'show' | 'wait' | 'answer';

/** Apply one keypad key to the typed text. */
export function applyKey(s: string, k: KeypadKey, maxChars = MAX_CHARS): string {
  if (k === 'back') return s.slice(0, -1);
  if (k === '-') return s.startsWith('-') ? s.slice(1) : `-${s}`;
  if (s.replace('-', '').length >= maxChars) return s;
  if (k === '.') return s.includes('.') ? s : `${s.replace(/^(-?)$/, '$10')}.`;
  if (/^[0-9]$/.test(k)) return s === '0' ? k : s === '-0' ? `-${k}` : s + k;
  return s;
}

/** Parse typed text; null when it isn't a number yet ("", "-", "."). */
export function parseInput(s: string): number | null {
  if (!/\d/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function GameScreen({ config, onQuit, onDone }: Props) {
  const engine = ENGINES[config.mode];
  // Snapshot data once per session: problem selection uses the log as it was at the start.
  const [setup] = useState(() => {
    const { attempts, prefs } = storage.peek();
    const range = rangeDef(config.mode, config.rangeId);
    const capMs = capFor(prefs, range.capKey);
    return {
      capMs,
      range,
      rangeId: range.id,
      sessionId: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      problems: buildSession({ pool: engine.pool(range.id), attempts, capMs }),
    };
  });
  const { problems, capMs, sessionId, rangeId, range } = setup;
  const memory = range.showMs !== undefined && range.waitMs !== undefined ? { showMs: range.showMs, waitMs: range.waitMs } : null;
  const firstPhase: Phase = memory ? 'show' : 'answer';

  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState('');
  const [combo, setCombo] = useState(0);
  const [miss, setMiss] = useState<Miss | null>(null);
  const [flash, setFlash] = useState(0);
  /** Shown under the next problem when an approximate answer was accepted. */
  const [exactNote, setExactNote] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState(() => performance.now());
  const [phase, setPhase] = useState<Phase>(firstPhase);
  /** performance.now() when the current look/wait phase began. */
  const [phaseAt, setPhaseAt] = useState(() => performance.now());

  const problem = problems[idx]!;
  const fastWay = useMemo(() => (miss ? engine.fastWay(miss.problem, miss.answer) : null), [miss, engine]);
  const prompt = engine.prompt(problem);

  function record(answer: number | null, correct: boolean, timeMs: number) {
    const attempt: Attempt = {
      mode: config.mode,
      a: problem.a,
      b: problem.b,
      ...(problem.variant ? { variant: problem.variant } : {}),
      answer,
      correct,
      timeMs: Math.round(timeMs),
      timed: config.timed,
      date: new Date().toISOString(),
      range: rangeId,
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
    setPhase(firstPhase);
    setPhaseAt(performance.now());
    setStartedAt(performance.now());
  }

  /** Look → wait → answer. The answer timer starts only when the number is gone and the wait is over. */
  function advancePhase() {
    if (phase === 'show') {
      setPhase('wait');
      setPhaseAt(performance.now());
    } else if (phase === 'wait') {
      setPhase('answer');
      setStartedAt(performance.now());
    }
  }

  function submit() {
    if (miss) return next();
    // Enter while looking = "got it", hide the number now (the wait still runs in full).
    if (phase === 'show') return advancePhase();
    if (phase !== 'answer') return;
    const value = parseInput(input);
    if (value === null) return;
    const timeMs = performance.now() - startedAt;
    const correct = engine.isCorrect(problem, value);
    record(value, correct, timeMs);
    if (correct) {
      setCombo((c) => c + 1);
      setFlash((f) => f + 1);
      setExactNote(Math.abs(value - problem.answer) > 1e-9 ? `${prompt} = ${engine.formatAnswer(problem, problem.answer)} exactly` : null);
      playSound('correct');
      next();
    } else {
      setCombo(0);
      setExactNote(null);
      setMiss({ problem, answer: value, timedOut: false });
      playSound('wrong');
    }
  }

  function onTimeout() {
    if (miss) return;
    const value = parseInput(input);
    record(value, false, capMs);
    setCombo(0);
    setExactNote(null);
    setMiss({ problem, answer: value, timedOut: true });
    playSound('wrong');
  }

  function onKey(k: KeypadKey) {
    if (k === 'enter') return submit();
    if (miss || phase !== 'answer') return;
    if ((k === '.' && !engine.keypad.decimal) || (k === '-' && !engine.keypad.negative)) return;
    setInput((s) => applyKey(s, k, engine.keypad.maxChars));
  }
  useKeyboardKeys(onKey);

  const long = prompt.length > 12 && !engine.answerIsPrompt;
  const digits = engine.answerIsPrompt ? String(problem.answer).length : 0;
  const memStyle = digits ? ({ '--mm-digits': digits } as CSSProperties) : undefined;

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
      {memory && phase !== 'answer' ? (
        <GameTimer
          key={phase}
          startedAt={phaseAt}
          capMs={phase === 'show' ? memory.showMs : memory.waitMs}
          timed
          running={!miss}
          onTimeout={advancePhase}
        />
      ) : (
        <GameTimer startedAt={startedAt} capMs={capMs} timed={config.timed} running={!miss} onTimeout={onTimeout} />
      )}

      <main className="mm-game__stage">
        {miss && fastWay ? (
          <div className="mm-miss" role="status">
            <div className="mm-miss__title serif">Not quite{miss.timedOut ? ' · time’s up' : ''}</div>
            {!engine.answerIsPrompt && <div className={`mm-miss__problem num ${long ? 'is-long' : ''}`}>{engine.prompt(miss.problem)}</div>}
            <div className={`mm-miss__answers ${engine.answerIsPrompt ? 'is-memory' : ''}`} style={memStyle}>
              <span className="mm-miss__mine num" aria-label="Your answer">
                <CrossIcon size={18} />
                {miss.answer === null ? <span className="muted">no answer</span> : <s>{engine.formatAnswer(miss.problem, miss.answer)}</s>}
              </span>
              <span className="mm-miss__right num" aria-label="Correct answer">
                <CheckIcon size={20} />
                {engine.formatAnswer(miss.problem, miss.problem.answer)}
              </span>
            </div>
            <FastWayCard way={fastWay} />
            {!engine.answerIsPrompt && <p className="mm-miss__note muted">This one will come back in your weak spots.</p>}
          </div>
        ) : phase === 'show' ? (
          <div className="mm-ask mm-mem">
            <div className="mm-mem__label muted">Remember</div>
            <div className="mm-ask__problem mm-mem__number num" style={memStyle} aria-live="polite">
              {prompt}
            </div>
            <div className="mm-mem__hint muted">Tap Enter when you have it</div>
          </div>
        ) : phase === 'wait' ? (
          <div className="mm-ask mm-mem">
            <div className="mm-mem__label muted">Hold it</div>
            <div className="mm-ask__problem mm-mem__number mm-mem__dots num" style={memStyle} aria-label={`${digits} digits hidden`}>
              {'•'.repeat(digits)}
            </div>
            <div className="mm-mem__hint muted">Type it when the bar runs out</div>
          </div>
        ) : (
          <div className="mm-ask">
            {engine.answerIsPrompt ? (
              <div className="mm-mem__label muted">Type the {digits}-digit number</div>
            ) : (
              <div className={`mm-ask__problem num ${long ? 'is-long' : ''}`} aria-live="polite">
                {prompt}
              </div>
            )}
            <div className={`mm-ask__answer num ${engine.answerIsPrompt ? 'is-memory' : ''}`} style={memStyle} aria-label="Your answer">
              {input ? input.replace('-', '−') : <span className="mm-ask__placeholder">?</span>}
              {flash > 0 && (
                <span key={flash} className="mm-ask__flash" aria-hidden>
                  <CheckIcon size={28} />
                </span>
              )}
            </div>
            {exactNote && (
              <div className="mm-ask__exact muted num">
                <CheckIcon size={14} /> {exactNote}
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="mm-game__pad">
        {miss ? (
          // After a mistake only Enter matters: one big target, more room for the fast way.
          <Button variant="dark" block className="mm-next" onPointerDown={(e) => { e.preventDefault(); next(); }} onClick={(e) => e.detail === 0 && next()}>
            Next <ReturnIcon size={22} />
          </Button>
        ) : (
          <Keypad onKey={onKey} decimal={engine.keypad.decimal} negative={engine.keypad.negative} enterDisabled={phase === 'wait' || (phase === 'answer' && parseInput(input) === null)} />
        )}
      </footer>
    </div>
  );
}
