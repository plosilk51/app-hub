import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { CheckIcon, CrossIcon, Meter, SegmentedControl, Switch } from '../../core/ui';
import { Chip } from './Chip';
import {
  addChild,
  addListEntry,
  applyNoteLinks,
  connect,
  deleteItem,
  disconnect,
  insertBetween,
  insertTargets,
  moveListEntry,
  pickOption,
  removeListEntry,
  setChoice,
  setColor,
  setColor2,
  toggleListEntry,
  updateItem,
  updateListEntry,
} from './logic/board';
import { canAddEdge, children, isDone, isOpenChoice, parents, progress, type Graph } from './logic/graph';
import { findByTitle } from './logic/notes';
import type { Size } from './logic/layout';
import { ChevronUpIcon } from './icons';
import { NotesView } from './NotesView';
import { Sheet } from './Sheet';
import { COLORS, KINDS, type ColorId, type ItemKind, type LifeBoardData, type Page } from './types';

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
  const [newRow, setNewRow] = useState('');
  const rowRef = useRef<HTMLInputElement>(null);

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
  const openChoice = isOpenChoice(graph, data.items, id);
  const between = insertTargets(data, id);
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
  const addRow = () => {
    const text = newRow.trim();
    if (!text) {
      rowRef.current?.focus();
      return;
    }
    setNewRow('');
    void update((d) => addListEntry(d, id, text));
    rowRef.current?.focus();
  };
  const swatch = (c: (typeof COLORS)[number], on: boolean, pick: (c: ColorId) => void, half = false) => {
    const m = meaning(c.id);
    return (
      <button
        key={c.id}
        type="button"
        className={half ? `lb-swatch lb-c-${item.color} lb-half lb-c2-${c.id}` : `lb-swatch lb-c-${c.id}`}
        aria-pressed={on}
        aria-label={`${half ? 'Second colour ' : ''}${c.name}${m ? `: ${m}` : ''}`}
        onClick={() => pick(c.id)}
      >
        <i>{on && <CheckIcon size={16} strokeWidth={3} />}</i>
        <span className={m ? 'lb-has' : undefined}>{m || c.name}</span>
      </button>
    );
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
          {COLORS.map((c) => swatch(c, item.color === c.id, (cid) => void update((d) => setColor(d, id, cid))))}
        </div>
        <div className="lb-colrow">
          <span>
            Half colour
            {item.color2 ? `: ${meaning(item.color2) || COLORS.find((c) => c.id === item.color2)?.name}` : ' (when it is two things at once)'}
          </span>
        </div>
        <div className="lb-swatches lb-swatches--half" role="group" aria-label="Second colour">
          <button
            type="button"
            className="lb-swatch lb-swatch--off"
            aria-pressed={!item.color2}
            aria-label="No second colour"
            onClick={() => void update((d) => setColor2(d, id, null))}
          >
            <i>{!item.color2 ? <CheckIcon size={16} strokeWidth={3} /> : <CrossIcon size={14} />}</i>
            <span>None</span>
          </button>
          {COLORS.filter((c) => c.id !== item.color).map((c) =>
            swatch(c, item.color2 === c.id, (cid) => void update((d) => setColor2(d, id, cid)), true),
          )}
        </div>

        <div className="lb-kind">
          <SegmentedControl label="Shown as" options={KINDS} value={item.kind} onChange={(kind) => set({ kind })} />
        </div>

        {openChoice ? (
          <div className="lb-meta lb-pickhint">Either / or: pick one of the options below.</div>
        ) : prog.total > 0 ? (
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

        {item.kind === 'list' && (
          <>
            <h3 className="lb-h3">List</h3>
            <ul className="lb-rowedit">
              {item.list.map((r, i) => (
                <li key={r.id} className={r.done ? 'lb-row--done' : undefined}>
                  <button
                    type="button"
                    className={`lb-rowcheck lb-c-${item.color}`}
                    aria-pressed={r.done}
                    aria-label={`Mark ${r.text} ${r.done ? 'not done' : 'done'}`}
                    onClick={() => void update((d) => toggleListEntry(d, id, r.id))}
                  >
                    <span className="lb-check__box">{r.done && <CheckIcon size={12} strokeWidth={3.5} />}</span>
                  </button>
                  <input
                    className="lb-rowin"
                    defaultValue={r.text}
                    aria-label={`Row ${i + 1}`}
                    enterKeyHint="done"
                    onChange={(e) => {
                      const text = e.target.value.trim();
                      if (text) void update((d) => updateListEntry(d, id, r.id, { text }));
                    }}
                    onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                  />
                  <button
                    type="button"
                    className="lb-rowbtn"
                    aria-label={`Move ${r.text} up`}
                    disabled={i === 0}
                    onClick={() => void update((d) => moveListEntry(d, id, r.id, -1))}
                  >
                    <ChevronUpIcon />
                  </button>
                  <button
                    type="button"
                    className="lb-rowbtn"
                    aria-label={`Remove ${r.text}`}
                    onClick={() => void update((d) => removeListEntry(d, id, r.id))}
                  >
                    <CrossIcon size={16} />
                  </button>
                </li>
              ))}
            </ul>
            <div className="lb-addrow">
              <input
                ref={rowRef}
                className="lb-input"
                placeholder="Add a row"
                aria-label="New row"
                enterKeyHint="enter"
                value={newRow}
                onChange={(e) => setNewRow(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addRow();
                  }
                }}
              />
              <button type="button" className="lb-smallbtn" onClick={addRow}>
                + Row
              </button>
            </div>
          </>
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

        <h3 className="lb-h3">{item.choice ? 'Under it: options, pick one' : 'Under it'}</h3>
        <div className="lb-orswitch">
          <Switch label="Either / or: only one of these" checked={item.choice} onChange={(on) => void update((d) => setChoice(d, id, on))} />
        </div>
        {item.choice && kids.length > 0 && (
          <div className="lb-opts" role="group" aria-label="Pick one">
            {kids.map((o) => {
              const it = data.items[o];
              if (!it) return null;
              const on = item.chosen === o;
              return (
                <button
                  key={o}
                  type="button"
                  className={`lb-opt lb-c-${it.color} ${on ? 'lb-on' : ''} ${item.chosen && !on ? 'lb-opt--off' : ''}`}
                  aria-pressed={on}
                  onClick={() => void update((d) => pickOption(d, id, o))}
                >
                  <i>{on && <CheckIcon size={14} strokeWidth={3} />}</i>
                  <span>{it.title}</span>
                  {on && <span className="lb-opt__tag">Picked</span>}
                </button>
              );
            })}
            {kids.length < 2 && <div className="lb-meta">Add at least two options under it.</div>}
          </div>
        )}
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
        {between.length > 0 && (
          <div className="lb-addrow">
            <select
              className="lb-input lb-select"
              aria-label="Put it in the middle of a line"
              value=""
              onChange={(e) => {
                const [from, to] = e.target.value.split('>');
                if (from && to) void update((d) => insertBetween(d, from, to, id));
              }}
            >
              <option value="">Put it in the middle of a line…</option>
              {between.map(([from, to]) => (
                <option key={`${from}>${to}`} value={`${from}>${to}`}>
                  {data.items[from]?.title} → {data.items[to]?.title}
                </option>
              ))}
            </select>
          </div>
        )}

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
