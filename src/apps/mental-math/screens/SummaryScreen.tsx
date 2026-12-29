import { useMemo } from 'react';
import { useStorage } from '../../../core/storage';
import { Button, Card, CheckIcon, CrossIcon, Screen, StatTile } from '../../../core/ui';
import { ENGINES } from '../logic/modes';
import { bestSprint } from '../logic/sprint';
import { formatSeconds } from '../logic/stats';
import { summarizeSession } from '../logic/summary';
import { storage } from '../storage';
import { FastWayCard } from './FastWayCard';

interface Props {
  sessionId: string;
  /** The session was a one-minute sprint: show the score and its record instead of the practice comparisons. */
  sprint?: boolean;
  onAgain: () => void;
  onHome: () => void;
}

function delta(now: number | null, before: number | null): string | undefined {
  if (now === null || before === null) return undefined;
  const d = (now - before) / 1000;
  if (Math.abs(d) < 0.05) return 'same as last time';
  return `${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(1)}s vs last`;
}

export function SummaryScreen({ sessionId, sprint, onAgain, onHome }: Props) {
  const { data } = useStorage(storage);
  const s = useMemo(() => summarizeSession(data.attempts, sessionId), [data.attempts, sessionId]);
  const best = useMemo(() => (sprint ? bestSprint(data.attempts, sessionId) : null), [data.attempts, sessionId, sprint]);

  return (
    <Screen
      onBack={onHome}
      title={sprint ? 'One minute · 12×12' : 'Session complete'}
      footer={
        <div className="mm-row">
          <Button block variant="secondary" onClick={onHome}>Home</Button>
          <Button block onClick={onAgain}>Play again</Button>
        </div>
      }
    >
      <div className="mm-summary">
        {sprint && (
          <div className="mm-sprint__result">
            <div className="mm-sprint__big num">{s.correct}</div>
            <div className="muted">correct in 60 seconds</div>
            {best !== null && s.correct > best && (
              <div className="mm-pb">
                <CheckIcon size={18} /> New record
              </div>
            )}
          </div>
        )}
        {!sprint && (s.newComboRecord || s.fastestSession) && (
          <div className="mm-pb">
            <CheckIcon size={18} />
            {s.newComboRecord ? 'New best combo' : 'Fastest session in this range'}
            {s.newComboRecord && s.fastestSession ? ' · fastest session' : ''}
          </div>
        )}
        <div className="mm-tiles">
          <StatTile label="Accuracy" value={s.total ? `${Math.round(s.accuracy * 100)}%` : '—'} hint={`${s.correct} of ${s.total}`} />
          <StatTile label="Median" value={formatSeconds(s.medianMs)} hint={sprint ? 'per answer' : delta(s.medianMs, s.prevMedianMs)} />
          {sprint ? (
            <StatTile label="Record" value={Math.max(best ?? 0, s.correct)} hint={best === null ? 'first sprint' : `was ${best} before`} />
          ) : (
            <StatTile label="Best combo" value={`×${s.bestCombo}`} hint={`record ×${Math.max(s.recordBefore, s.bestCombo)}`} />
          )}
        </div>

        {s.missed.length > 0 ? (
          <section>
            <h2 className="mm-h2">Missed ({s.missed.length})</h2>
            <div className="mm-missed">
              {s.missed.map((m, i) => (
                <Card key={i}>
                  <div className="mm-missed__head num">
                    <span>
                      {!ENGINES[m.mode].answerIsPrompt && <>{ENGINES[m.mode].prompt(m)} = </>}<strong>{ENGINES[m.mode].formatAnswer(m, ENGINES[m.mode].expected(m))}</strong>
                    </span>
                    <span className="mm-missed__mine">
                      <CrossIcon size={16} />
                      {m.answer === null ? 'no answer' : <s>{ENGINES[m.mode].formatAnswer(m, m.answer)}</s>}
                    </span>
                  </div>
                  <FastWayCard way={ENGINES[m.mode].fastWay(m, m.answer)} compact />
                </Card>
              ))}
            </div>
          </section>
        ) : s.total > 0 && (
          <Card tone="muted" className="mm-perfect">
            <CheckIcon /> No misses this session.
          </Card>
        )}
      </div>
    </Screen>
  );
}
