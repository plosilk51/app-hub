import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useHost } from '../../core/app';
import { useStorage } from '../../core/storage';
import { BackIcon, IconButton } from '../../core/ui';
import { Board, type BoardHandle } from './Board';
import { ChevronDownIcon, MoonIcon } from './icons';
import { ItemSheet } from './ItemSheet';
import { LegendSheet } from './LegendSheet';
import { addItem, addPage, currentPage, insertNewBetween, newId, setCurrentPage, setTheme, toggleListEntry, updateItem } from './logic/board';
import { buildGraph, pageSummary, summaryText } from './logic/graph';
import type { Point } from './logic/layout';
import { PagesSheet } from './PagesSheet';
import { storage } from './storage';
import { useDriveSync } from './useDriveSync';
import { useResolvedTheme } from './useTheme';
import './lb.css';

type SheetState = { mode: 'item'; id: string; selectTitle: boolean } | { mode: 'pages' } | { mode: 'legend' } | null;

const isResume = (s: unknown): s is { pageId: string } =>
  typeof s === 'object' && s !== null && typeof (s as { pageId?: unknown }).pageId === 'string';

export default function LifeBoardApp() {
  const host = useHost();
  const { data, ready, update } = useStorage(storage);
  const theme = useResolvedTheme(data.prefs?.theme ?? 'system');
  const [rawSheet, setSheet] = useState<SheetState>(null);
  const board = useRef<BoardHandle>(null);
  const page = useMemo(() => currentPage(data), [data]);
  const sync = useDriveSync(data, ready, update);

  // Reopen the page from the hub's Continue card.
  const resumed = useRef(false);
  useEffect(() => {
    if (!ready || resumed.current) return;
    resumed.current = true;
    const s = host.resumeState;
    if (isResume(s) && s.pageId !== data.currentPageId && data.pages.some((p) => p.id === s.pageId)) {
      void update((d) => setCurrentPage(d, s.pageId));
    }
  }, [ready, host.resumeState, data, update]);

  // A board always has at least one page.
  useEffect(() => {
    if (ready && !page) void update((d) => (d.pages.length ? d : addPage(d, 'My board')));
  }, [ready, page, update]);

  const pageId = page?.id;
  const pageName = page?.name;
  const { setResumePoint } = host;
  useEffect(() => {
    if (ready && pageId && pageName) setResumePoint(pageName, { pageId });
  }, [ready, pageId, pageName, setResumePoint]);

  const graph = useMemo(() => buildGraph(data.edges, data.items), [data.edges, data.items]);
  const items = useMemo(() => Object.values(data.items).filter((it) => it.pageId === pageId), [data.items, pageId]);
  const edges = useMemo(
    () => data.edges.filter((e) => data.items[e.from]?.pageId === pageId && data.items[e.to]?.pageId === pageId),
    [data.edges, data.items, pageId],
  );

  const openItem = useCallback((id: string, selectTitle = false) => {
    setSheet({ mode: 'item', id, selectTitle });
    board.current?.focus(id);
  }, []);
  const closeSheet = useCallback(() => setSheet(null), []);
  const toggle = useCallback(
    (id: string) => void update((d) => (d.items[id] ? updateItem(d, id, { done: !d.items[id].done }) : d)),
    [update],
  );
  const toggleRow = useCallback((id: string, rowId: string) => void update((d) => toggleListEntry(d, id, rowId)), [update]);
  const insert = useCallback(
    (from: string, to: string) => {
      const id = newId('i');
      void update((d) => {
        const kind = d.items[to]?.kind === 'task' ? 'task' : 'step';
        const sizes = { from: board.current?.sizeOf(from), to: board.current?.sizeOf(to) };
        return insertNewBetween(d, from, to, kind, kind === 'task' ? 'New task' : 'New box', sizes, id);
      }).then(() => openItem(id, true));
    },
    [update, openItem],
  );
  const move = useCallback((id: string, x: number, y: number) => update((d) => updateItem(d, id, { x, y })), [update]);
  const addGoal = useCallback(
    (at: Point) => {
      if (!pageId) return;
      const id = newId('i');
      void update((d) => addItem(d, { pageId, title: 'New goal', kind: 'goal', color: 'clay', ...at }, id)).then(() =>
        openItem(id, true),
      );
    },
    [pageId, update, openItem],
  );
  const switchPage = (id: string) => {
    setSheet(null);
    if (id === pageId) board.current?.fit();
    else void update((d) => setCurrentPage(d, id)); // the board fits a newly shown page by itself
  };
  const sizeOf = useCallback((id: string) => board.current?.sizeOf(id), []);

  // An item sheet whose item is gone (deleted, or on another page) counts as closed.
  const selectedId = rawSheet?.mode === 'item' && data.items[rawSheet.id]?.pageId === pageId ? rawSheet.id : null;
  const sheet = rawSheet?.mode === 'item' && !selectedId ? null : rawSheet;

  if (!ready || !page) return <div className="lb-root" data-theme={theme} />;

  return (
    <div className={`lb-root ${sheet ? 'lb-sheet-open' : ''}`} data-theme={theme}>
      <header className="lb-top">
        <button type="button" className="lb-pagebtn" aria-label={`Page: ${page.name}. Switch page`} onClick={() => setSheet({ mode: 'pages' })}>
          <h1 className="lb-pagename">
            <span>{page.name}</span>
            <ChevronDownIcon />
          </h1>
          <span className="lb-summary">{summaryText(pageSummary(data.items, data.edges, page.id))}</span>
        </button>
        <IconButton
          aria-label={theme === 'dark' ? 'Switch to light' : 'Switch to dark'}
          className="lb-topbtn"
          onClick={() => void update((d) => setTheme(d, theme === 'dark' ? 'light' : 'dark'))}
        >
          <MoonIcon />
        </IconButton>
        <IconButton aria-label="Back to hub" className="lb-topbtn" onClick={host.exit}>
          <BackIcon size={22} />
        </IconButton>
      </header>

      <Board
        ref={board}
        pageId={page.id}
        items={items}
        allItems={data.items}
        edges={edges}
        graph={graph}
        selectedId={selectedId}
        sheetOpen={sheet !== null}
        legend={page.legend}
        onOpen={openItem}
        onToggle={toggle}
        onToggleRow={toggleRow}
        onInsert={insert}
        onMove={move}
        onBackground={closeSheet}
        onAddGoal={addGoal}
        onLegend={() => setSheet({ mode: 'legend' })}
      />

      {sheet?.mode === 'item' && selectedId && (
        <ItemSheet
          key={selectedId}
          id={selectedId}
          data={data}
          page={page}
          graph={graph}
          selectTitle={sheet.selectTitle}
          update={update}
          sizeOf={sizeOf}
          onOpen={openItem}
          onClose={closeSheet}
          onLegend={() => setSheet({ mode: 'legend' })}
        />
      )}
      {sheet?.mode === 'pages' && <PagesSheet data={data} page={page} update={update} onSwitch={switchPage} onClose={closeSheet} sync={sync} />}
      {sheet?.mode === 'legend' && <LegendSheet key={page.id} page={page} update={update} onClose={closeSheet} />}
    </div>
  );
}
