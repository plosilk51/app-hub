import { useMemo } from 'react';
import { useStorage } from '../../../core/storage';
import { Button, Card, CheckIcon, CrossIcon, Screen, StatTile } from '../../../core/ui';
import { ENGINES } from '../logic/modes';
import { formatSeconds } from '../logic/stats';
import { summarizeSession } from '../logic/summary';
import { storage } from '../storage';
import { FastWayCard } from './FastWayCard';

interface Props {
  sessionId: string;
  onAgain: () => void;
  onHome: () => void;
}

function delta(now: number | null, before: number | null): string | undefined {
  if (now === null || before === null) return undefined;
  const d = (now - before) / 1000;
  if (Math.abs(d) < 0.05) return 'same as last time';
  return `${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(1)}s vs last`;
}

export function SummaryScreen({ sessionId, onAgain, onHome }: Props) {
  const { data } = useStorage(storage);
  const s = useMemo(() => summarizeSession(data.attempts, sessionId), [data.attempts, sessionId]);

  return (
    <Screen
      onBack={onHome}
      title="Session complete"
      footer={
        <div className="mm-row">
          <Button block variant="secondary" onClick={onHome}>Home</Button>
          <Button block onClick={onAgain}>Play again</Button>
        </div>
      }
    >
      <div className="mm-summary">
        {(s.newComboRecord || s.fastestSession) && (
          <div className="mm-pb">
            <CheckIcon size={18} />
            {s.newComboRecord ? 'New best combo' : 'Fastest session in this range'}
            {s.newComboRecord && s.fastestSession ? ' · fastest session' : ''}
          </div>
        )}
        <div className="mm-tiles">
          <StatTile label="Accuracy" value={`${Math.round(s.accuracy * 100)}%`} hint={`${s.correct} of ${s.total}`} />
          <StatTile label="Median" value={formatSeconds(s.medianMs)} hint={delta(s.medianMs, s.prevMedianMs)} />
          <StatTile label="Best combo" value={`×${s.bestCombo}`} hint={`record ×${Math.max(s.recordBefore, s.bestCombo)}`} />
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
        ) : (
          <Card tone="muted" className="mm-perfect">
            <CheckIcon /> No misses this session.
          </Card>
        )}
      </div>
    </Screen>
  );
}
