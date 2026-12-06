import { useEffect, useRef, useState } from 'react';
import { TimerBar } from '../../../core/ui';
import { formatSeconds } from '../logic/stats';

interface Props {
  /** performance.now() when the problem appeared. */
  startedAt: number;
  capMs: number;
  timed: boolean;
  running: boolean;
  onTimeout: () => void;
}

/** Owns its own animation frame loop so only the bar re-renders, not the whole game. */
export function GameTimer({ startedAt, capMs, timed, running, onTimeout }: Props) {
  const [elapsed, setElapsed] = useState(0);
  const timeoutRef = useRef(onTimeout);
  useEffect(() => {
    timeoutRef.current = onTimeout;
  });

  useEffect(() => {
    if (!running) return;
    let raf = 0;
    let fired = false;
    const tick = () => {
      const e = performance.now() - startedAt;
      setElapsed(e);
      if (timed && e >= capMs) {
        if (!fired) {
          fired = true;
          timeoutRef.current();
        }
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [startedAt, capMs, timed, running]);

  const fraction = timed ? 1 - elapsed / capMs : Math.min(1, elapsed / capMs);
  return (
    <div className="mm-timer">
      <TimerBar fraction={fraction} mode={timed ? 'countdown' : 'elapsed'} />
      <span className="mm-timer__text num muted">{timed ? formatSeconds(Math.max(0, capMs - elapsed)) : formatSeconds(elapsed)}</span>
    </div>
  );
}
