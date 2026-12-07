import { memo } from 'react';
import { CheckIcon } from '../../core/ui';
import { NotesIcon } from './icons';
import type { Item } from './types';

export interface ItemStats {
  done: number;
  total: number;
  isDone: boolean;
}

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
  const { kind, title, color } = item;
  const hasNotes = item.notes.trim().length > 0;
  const cls = [
    'lb-item',
    `lb-${kind}`,
    `lb-c-${color}`,
    stats.isDone && 'lb-done',
    selected && 'lb-sel',
    dimmed && 'lb-dim',
    dragging && 'lb-drag',
  ]
    .filter(Boolean)
    .join(' ');
  const label =
    kind === 'task'
      ? `${title}, task${item.done ? ', done' : ''}`
      : `${title}, ${kind === 'goal' ? 'goal' : 'box'}${stats.total ? `, ${stats.done} of ${stats.total} done` : stats.isDone ? ', done' : ''}`;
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
          {titleEl}
        </>
      ) : (
        <>
          {titleEl}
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
