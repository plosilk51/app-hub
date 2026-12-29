import { memo } from 'react';
import { CheckIcon } from '../../core/ui';
import { NotesIcon, OrIcon } from './icons';
import type { ItemStatsLike as ItemStats } from './logic/snapshotTypes';
import type { Item } from './types';

export type { ItemStatsLike as ItemStats } from './logic/snapshotTypes';

interface Props {
  item: Item;
  x: number;
  y: number;
  stats: ItemStats;
  selected: boolean;
  dimmed: boolean;
  dragging: boolean;
  register: (id: string, el: HTMLDivElement | null) => void;
}

/** One item on the board. Pointer and key handling is delegated to the Board via data attributes. */
export const ItemView = memo(function ItemView({ item, x, y, stats, selected, dimmed, dragging, register }: Props) {
  const { kind, title, color, color2 } = item;
  const hasNotes = item.notes.trim().length > 0;
  const cls = [
    'lb-item',
    `lb-${kind}`,
    `lb-c-${color}`,
    color2 && `lb-half lb-c2-${color2}`,
    stats.aside && 'lb-aside',
    stats.isDone && 'lb-done',
    selected && 'lb-sel',
    dimmed && 'lb-dim',
    dragging && 'lb-drag',
  ]
    .filter(Boolean)
    .join(' ');
  const kindName = kind === 'goal' ? 'goal' : kind === 'step' ? 'box' : kind;
  const choiceText = stats.choice ?? '';
  const label =
    (kind === 'task'
      ? `${title}, task${item.done ? ', done' : ''}`
      : `${title}, ${kindName}${stats.total ? `, ${stats.done} of ${stats.total} done` : stats.isDone ? ', done' : ''}`) +
    (choiceText ? `, either or: ${choiceText}` : '') +
    (stats.aside ? ', not picked' : '');
  const orTag = stats.choice && (
    <span className={`lb-ortag ${stats.choice === 'Pick one' ? 'lb-ortag--open' : ''}`}>
      <OrIcon />
      <span>{choiceText}</span>
    </span>
  );
  const titleEl = (
    <span className="lb-title">
      {title}
      {hasNotes && <NotesIcon className="lb-noteicon" />}
    </span>
  );

  return (
    <div
      ref={(el) => register(item.id, el)}
      className={cls}
      data-lb-id={item.id}
      role="button"
      tabIndex={0}
      aria-label={label}
      style={{ transform: `translate(${x}px, ${y}px)` }}
    >
      {kind === 'task' ? (
        <>
          <button
            type="button"
            className="lb-check"
            data-lb-act="check"
            aria-label={`Mark ${title} ${item.done ? 'not done' : 'done'}`}
            aria-pressed={item.done}
          >
            <span className="lb-check__box">{item.done && <CheckIcon size={14} strokeWidth={3.5} />}</span>
          </button>
          <span className="lb-taskmain">
            {titleEl}
            {orTag}
          </span>
        </>
      ) : kind === 'list' ? (
        <>
          {titleEl}
          {orTag}
          {item.list.length ? (
            <span className="lb-rows">
              {item.list.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className={`lb-row ${r.done ? 'lb-row--done' : ''}`}
                  data-lb-act="row"
                  data-lb-row={r.id}
                  aria-pressed={r.done}
                  aria-label={`${r.text}: mark ${r.done ? 'not done' : 'done'}`}
                >
                  <span className="lb-check__box">{r.done && <CheckIcon size={12} strokeWidth={3.5} />}</span>
                  <span className="lb-row__text">{r.text}</span>
                </button>
              ))}
            </span>
          ) : (
            <span className="lb-rows lb-rows--empty">Tap to add rows</span>
          )}
        </>
      ) : (
        <>
          {titleEl}
          {orTag}
          {stats.total > 0 &&
            (kind === 'goal' ? (
              <span className="lb-goalprog">
                <span className="lb-goalbar">
                  <span style={{ width: `${(stats.done / stats.total) * 100}%` }} />
                </span>
                <span className="lb-goalcount">
                  {stats.done}/{stats.total}
                </span>
              </span>
            ) : (
              <span className="lb-stepprog">
                {stats.done} of {stats.total} done
              </span>
            ))}
        </>
      )}
    </div>
  );
});
