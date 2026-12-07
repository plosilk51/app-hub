import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { CheckIcon, Meter, SegmentedControl } from '../../core/ui';
import { Chip } from './Chip';
import { addChild, applyNoteLinks, connect, deleteItem, disconnect, updateItem } from './logic/board';
import { canAddEdge, children, isDone, parents, progress, type Graph } from './logic/graph';
import { findByTitle } from './logic/notes';
import type { Size } from './logic/layout';
import { NotesView } from './NotesView';
import { Sheet } from './Sheet';
import { COLORS, KINDS, type ItemKind, type LifeBoardData, type Page } from './types';

type Update = (fn: (d: LifeBoardData) => LifeBoardData) => Promise<unknown>;

interface Props {
  id: string;
  data: LifeBoardData;
  page: Page;
  graph: Graph;
  selectTitle: boolean;
  update: Update;
  sizeOf: (id: string) => Size | undefined;
  onOpen: (id: string) => void;
  onClose: () => void;
  onLegend: () => void;
}

/** The sheet for one item. Mounted with key={id}, so local state resets per item. */
export function ItemSheet({ id, data, page, graph, selectTitle, update, sizeOf, onOpen, onClose, onLegend }: Props) {
  const item = data.items[id];
  const titleRef = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState(false);
  const editingRef = useRef(false);
  const [armDelete, setArmDelete] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const newRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (selectTitle && titleRef.current) {
      titleRef.current.focus();
      titleRef.current.select();
    }
  }, [selectTitle]);

  // Leaving the sheet while editing notes still connects their [[links]].
  useEffect(
    () => () => {
      if (editingRef.current) void update((d) => applyNoteLinks(d, id));
    },
    [update, id],
  );

  if (!item) return null;
  const meaning = (c: string) => page.legend[c as keyof Page['legend']]?.trim() ?? '';
  const prog = progress(graph, data.items, id);
  const kids = children(graph, id);
  const ups = parents(graph, id);
  const candidates = Object.values(data.items)
    .filter((o) => o.pageId === item.pageId && canAddEdge(data.items, data.edges, o.id, id))
    .sort((a, b) => a.title.localeCompare(b.title));

  const set = (patch: Parameters<typeof updateItem>[2]) => void update((d) => updateItem(d, id, patch));
  const setEditingBoth = (v: boolean) => {
    editingRef.current = v;
    setEditing(v);
  };
  const finishNotes = () => {
    setEditingBoth(false);
    void update((d) => applyNoteLinks(d, id));
  };
  const addUnder = (kind: ItemKind) => {
    const title = newTitle.trim();
    if (!title) {
      newRef.current?.focus();
      return;
    }
    setNewTitle('');
    void update((d) => addChild(d, id, kind, title, sizeOf(id)));
  };
  const onNewKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addUnder('task');
    }
  };

  const chipsFor = (ids: readonly string[], remove: (other: string) => void) =>
    ids.map((o) => {
      const it = data.items[o];
      return it ? (
        <Chip key={o} item={it} done={isDone(graph, data.items, o)} onOpen={() => onOpen(o)} onRemove={() => remove(o)} />
      ) : null;
    });

  return (
    <Sheet
      label={`Item: ${item.title}`}
      onClose={onClose}
      head={
        <input
          ref={titleRef}
          className="lb-titlein"
          defaultValue={item.title}
          aria-label="Title"
          enterKeyHint="done"
          onChange={(e) => set({ title: e.target.value.trim() || 'Untitled' })}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
      }
    >
      <div onClickCapture={(e) => !(e.target as Element).closest('.lb-del') && setArmDelete(false)}>
        <div className="lb-colrow">
          <span>Colour{meaning(item.color) ? `: ${meaning(item.color)}` : ''}</span>
          <button type="button" className="lb-link" onClick={onLegend}>
            Edit meanings
          </button>
        </div>
        <div className="lb-swatches" role="group" aria-label="Colour">
          {COLORS.map((c) => {
            const m = meaning(c.id);
            const on = item.color === c.id;
            return (
              <button
                key={c.id}
                type="button"
                className={`lb-swatch lb-c-${c.id}`}
                aria-pressed={on}
                aria-label={`${c.name}${m ? `: ${m}` : ''}`}
                onClick={() => set({ color: c.id })}
              >
                <i>{on && <CheckIcon size={16} strokeWidth={3} />}</i>
                <span className={m ? 'lb-has' : undefined}>{m || c.name}</span>
              </button>
            );
          })}
        </div>

        <div className="lb-kind">
          <SegmentedControl label="Shown as" options={KINDS} value={item.kind} onChange={(kind) => set({ kind })} />
        </div>

        {prog.total > 0 ? (
          <div className={`lb-prog lb-c-${item.color}`}>
            <Meter value={prog.done / prog.total} label={`${prog.done} of ${prog.total} done`} />
            <div className="lb-meta">
              {prog.done} of {prog.total} {prog.total === 1 ? 'thing' : 'things'} under it done
            </div>
          </div>
        ) : (
          <button
            type="button"
            className={`lb-bigcheck lb-c-${item.color} ${item.done ? 'lb-on' : ''}`}
            aria-pressed={item.done}
            onClick={() => set({ done: !item.done })}
          >
            <i>{item.done && <CheckIcon size={16} strokeWidth={3} />}</i>
            {item.done ? 'Done' : 'Mark as done'}
          </button>
        )}

        <h3 className="lb-h3">
          Notes
          {editing ? (
            <button type="button" className="lb-link" onClick={finishNotes}>
              Done
            </button>
          ) : (
            <button type="button" className="lb-link" onClick={() => setEditingBoth(true)}>
              Edit
            </button>
          )}
        </h3>
        {editing ? (
          <>
            <textarea
              className="lb-textarea"
              defaultValue={item.notes}
              aria-label="Notes"
              autoFocus
              onChange={(e) => set({ notes: e.target.value })}
            />
            <div className="lb-tip">- for lists, **bold**. Type [[Item name]] to connect to another item.</div>
          </>
        ) : (
          <div className="lb-notes">
            {item.notes.trim() ? (
              <NotesView text={item.notes} resolve={(t) => findByTitle(data.items, item.pageId, t)} onOpen={onOpen} />
            ) : (
              <span className="lb-muted">No notes yet. Tap Edit to add some.</span>
            )}
          </div>
        )}

        <h3 className="lb-h3">Under it</h3>
        <div className="lb-chips">
          {kids.length ? chipsFor(kids, (o) => void update((d) => disconnect(d, id, o))) : <span className="lb-meta">Nothing yet.</span>}
        </div>
        <div className="lb-addrow">
          <input
            ref={newRef}
            className="lb-input"
            placeholder="Add something under it"
            aria-label="New item name"
            enterKeyHint="done"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={onNewKey}
          />
          <button type="button" className="lb-smallbtn" onClick={() => addUnder('step')}>
            + Box
          </button>
          <button type="button" className="lb-smallbtn" onClick={() => addUnder('task')}>
            + Task
          </button>
        </div>

        <h3 className="lb-h3">Part of</h3>
        <div className="lb-chips">
          {ups.length ? (
            chipsFor(ups, (o) => void update((d) => disconnect(d, o, id)))
          ) : (
            <span className="lb-meta">Not under anything. It stands on its own.</span>
          )}
        </div>
        <div className="lb-addrow">
          <select
            className="lb-input lb-select"
            aria-label="Also put it under"
            value=""
            onChange={(e) => {
              const from = e.target.value;
              if (from) void update((d) => connect(d, from, id));
            }}
          >
            <option value="">Also put it under…</option>
            {candidates.map((o) => (
              <option key={o.id} value={o.id}>
                {o.title}
              </option>
            ))}
          </select>
        </div>

        <div className="lb-foot">
          <button
            type="button"
            className={`lb-del ${armDelete ? 'lb-armed' : ''}`}
            onClick={() => {
              if (!armDelete) {
                setArmDelete(true);
                return;
              }
              editingRef.current = false;
              onClose();
              void update((d) => deleteItem(d, id));
            }}
          >
            {armDelete ? 'Tap again to delete' : 'Delete'}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
