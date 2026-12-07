import { setLegend } from './logic/board';
import { Sheet } from './Sheet';
import { COLORS, type LifeBoardData, type Page } from './types';

interface Props {
  page: Page;
  update: (fn: (d: LifeBoardData) => LifeBoardData) => Promise<unknown>;
  onClose: () => void;
}

/** "What colours mean": one meaning per colour, per page, saved as you type. */
export function LegendSheet({ page, update, onClose }: Props) {
  return (
    <Sheet label="What colours mean" onClose={onClose} head={<h2 className="lb-sheet__title">What colours mean</h2>}>
      <p className="lb-meta lb-legend-intro">For the page {page.name}. Leave a colour empty if you don’t use it.</p>
      {COLORS.map((c) => (
        <div key={c.id} className={`lb-legrow lb-c-${c.id}`}>
          <i aria-hidden="true" />
          <label htmlFor={`lb-leg-${c.id}`}>{c.name}</label>
          <input
            id={`lb-leg-${c.id}`}
            className="lb-input"
            defaultValue={page.legend[c.id] ?? ''}
            placeholder={`e.g. ${c.placeholder}`}
            enterKeyHint="done"
            onChange={(e) => {
              const v = e.target.value;
              void update((d) => setLegend(d, page.id, c.id, v));
            }}
          />
        </div>
      ))}
    </Sheet>
  );
}
