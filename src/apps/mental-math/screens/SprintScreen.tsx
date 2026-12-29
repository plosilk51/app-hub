import { useEffect, useState } from 'react';
import { playSound } from '../../../core/sound';
import { CheckIcon, CrossIcon, IconButton, Keypad, useKeyboardKeys, type KeypadKey } from '../../../core/ui';
import { SPRINT_MS, SPRINT_RANGE_ID, sprintDeck } from '../logic/sprint';
import type { Attempt, Problem } from '../logic/types';
import { storage } from '../storage';
import { applyKey, parseInput } from './GameScreen';
import { GameTimer } from './GameTimer';

interface Props {
  onQuit: () => void;
  onDone: (sessionId: string) => void;
}

/** Pause on "Time's up" so a tap meant for the keypad can't hit a button on the summary. */
const END_PAUSE_MS = 1200;

/**
 * As many 12×12 problems as possible in one minute. A right answer is accepted the moment it is typed;
 * Enter on a wrong one counts as a miss, shows the right answer under the next problem and moves on.
 */
export function SprintScreen({ onQuit, onDone }: Props) {
  const [sessionId] = useState(() => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`);
  const [startedAt] = useState(() => performance.now());
  const [problemAt, setProblemAt] = useState(startedAt);
  const [deck, setDeck] = useState(() => sprintDeck());
  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState('');
  const [score, setScore] = useState(0);
  const [lastMiss, setLastMiss] = useState<Problem | null>(null);
  const [over, setOver] = useState(false);

  const problem = deck[idx]!;

  useEffect(() => {
    if (!over) return;
    const t = setTimeout(() => onDone(sessionId), END_PAUSE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once, when the minute ends
  }, [over]);

  function finish() {
    if (over) return;
    setOver(true);
    playSound('complete');
  }

  function answer(value: number, now: number) {
    const correct = value === problem.answer;
    const attempt: Attempt = {
      mode: 'mul',
      a: problem.a,
      b: problem.b,
      answer: value,
      correct,
      timeMs: Math.round(now - problemAt),
      timed: true,
      date: new Date().toISOString(),
      range: SPRINT_RANGE_ID,
      session: sessionId,
      sprint: true,
    };
    // Saved immediately after every answer.
    void storage.update((d) => ({ ...d, attempts: [...d.attempts, attempt] }));
    if (correct) setScore(score + 1);
    setLastMiss(correct ? null : problem);
    playSound(correct ? 'correct' : 'wrong');
    if (idx + 1 >= deck.length) {
      setDeck(sprintDeck(Math.random, problem));
      setIdx(0);
    } else {
      setIdx(idx + 1);
    }
    setInput('');
    setProblemAt(now);
  }

  function onKey(k: KeypadKey) {
    if (over || k === '.' || k === '-') return;
    const now = performance.now();
    if (now - startedAt >= SPRINT_MS) return finish();
    const text = k === 'enter' ? input : applyKey(input, k);
    const value = parseInput(text);
    if (value !== null && (k === 'enter' || (k !== 'back' && value === problem.answer))) return answer(value, now);
    setInput(text);
  }
  useKeyboardKeys(onKey);

  return (
    <div className="mm-game">
      <header className="mm-game__top">
        <IconButton aria-label="Quit sprint" onClick={onQuit}>
          <CrossIcon />
        </IconButton>
        <div className="mm-sprint__score num" aria-label={`${score} correct`}>
          <CheckIcon size={20} /> {score}
        </div>
      </header>
      <GameTimer startedAt={startedAt} capMs={SPRINT_MS} timed running={!over} onTimeout={finish} />

      <main className="mm-game__stage">
        {over ? (
          <div className="mm-ask" role="status">
            <div className="mm-sprint__over serif">Time’s up</div>
          </div>
        ) : (
          <div className="mm-ask">
            <div className="mm-ask__problem num" aria-live="polite">
              {problem.a} × {problem.b}
            </div>
            <div className="mm-ask__answer num" aria-label="Your answer">
              {input || <span className="mm-ask__placeholder">?</span>}
            </div>
            <div className="mm-sprint__miss num" role="status">
              {lastMiss && (
                <>
                  <CrossIcon size={16} /> {lastMiss.a} × {lastMiss.b} = {lastMiss.answer}
                </>
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="mm-game__pad">
        <Keypad onKey={onKey} enterDisabled={over || parseInput(input) === null} />
      </footer>
    </div>
  );
}
