export interface TimerBarProps {
  /** 0..1 portion of the bar that is filled. */
  fraction: number;
  /** "countdown" turns accent when below 25%; "elapsed" stays neutral. */
  mode: 'countdown' | 'elapsed';
}

/** Thin bar for game timers. Drive `fraction` from requestAnimationFrame. */
export function TimerBar({ fraction, mode }: TimerBarProps) {
  const f = Math.max(0, Math.min(1, fraction));
  const low = mode === 'countdown' && f < 0.25;
  return (
    <div className="ui-timer" aria-hidden>
      <div className={`ui-timer__fill ${low ? 'is-low' : ''}`} style={{ transform: `scaleX(${f})` }} />
    </div>
  );
}
