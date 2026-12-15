import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type Ref,
} from 'react';
import { Edges } from './Edges';
import { FitIcon, PlusIcon } from './icons';
import { ItemView, type ItemStats } from './ItemView';
import { children, parents, setAside, type Graph } from './logic/graph';
import { edgeKindFor, statsFor } from './logic/snapshotStats';
import { clampZoom, edgePointAt, fitView, focusView, toWorld, zoomAt, type Point, type Rect, type Size, type View } from './logic/layout';
import { COLORS, type Edge, type Item, type Page } from './types';

export interface BoardHandle {
  /** Scale and centre the whole page. */
  fit: (animate?: boolean) => void;
  /** Glide so the item sits in the visible band above the sheet. */
  focus: (id: string) => void;
  /** Measured size of an item (layout px), if rendered. */
  sizeOf: (id: string) => Size | undefined;
}

interface Props {
  ref?: Ref<BoardHandle>;
  pageId: string;
  /** Items on this page. */
  items: Item[];
  allItems: Record<string, Item>;
  /** Edges on this page. */
  edges: Edge[];
  graph: Graph;
  selectedId: string | null;
  sheetOpen: boolean;
  legend: Page['legend'];
  onOpen: (id: string) => void;
  onToggle: (id: string) => void;
  /** Tick or untick one checklist row of a List. */
  onToggleRow: (id: string, rowId: string) => void;
  /** The + in the middle of a line was tapped: put a new item there. */
  onInsert: (from: string, to: string) => void;
  onMove: (id: string, x: number, y: number) => Promise<unknown>;
  onBackground: () => void;
  onAddGoal: (at: Point) => void;
  onLegend: () => void;
}

const TAP_SLOP = 7;
/** Where along a line its + may sit, best first. */
const INSERT_AT = [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8, 0.12, 0.88];
const GLIDE_MS = 350;
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Gesture {
  x: number;
  y: number;
  tx: number;
  ty: number;
  target: Element | null;
  node: string | null;
  nx: number;
  ny: number;
  moved: boolean;
}
interface Pinch {
  d: number;
  k: number;
  mx: number;
  my: number;
  tx: number;
  ty: number;
}
interface Drag {
  id: string;
  x: number;
  y: number;
}

/** The pannable, zoomable board: dot grid, lines, items, legend strip and floating buttons. */
export function Board(props: Props) {
  const { ref, pageId, items, allItems, edges, graph, selectedId, sheetOpen, legend } = props;
  const stageRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const view = useRef<View>({ k: 1, tx: 0, ty: 60 });
  const glideTimer = useRef<number | undefined>(undefined);
  const cb = useRef(props);
  useLayoutEffect(() => {
    cb.current = props;
  });

  // ---- view transform (transform-only, never re-renders React) ----
  const applyView = useCallback(() => {
    const { k, tx, ty } = view.current;
    const world = worldRef.current;
    const stage = stageRef.current;
    if (world) world.style.transform = `translate(${tx}px, ${ty}px) scale(${k})`;
    if (stage) {
      stage.style.backgroundPosition = `${tx}px ${ty}px`;
      stage.style.backgroundSize = `${24 * k}px ${24 * k}px`;
    }
  }, []);
  const stopGlide = useCallback(() => {
    window.clearTimeout(glideTimer.current);
    worldRef.current?.classList.remove('lb-glide');
    stageRef.current?.classList.remove('lb-glide');
  }, []);
  const setView = useCallback(
    (next: View, animate: boolean) => {
      view.current = next;
      stopGlide();
      if (animate && !reducedMotion()) {
        worldRef.current?.classList.add('lb-glide');
        stageRef.current?.classList.add('lb-glide');
        glideTimer.current = window.setTimeout(stopGlide, GLIDE_MS + 30);
      }
      applyView();
    },
    [applyView, stopGlide],
  );

  // ---- item sizes, measured from the DOM ----
  const [sizes, setSizes] = useState<Record<string, Size>>({});
  const els = useRef(new Map<string, HTMLDivElement>());
  const ro = useRef<ResizeObserver | null>(null);
  const measure = useCallback((targets: Iterable<HTMLDivElement>) => {
    const found: Record<string, Size> = {};
    for (const el of targets) {
      const id = el.dataset.lbId;
      if (id) found[id] = { w: el.offsetWidth, h: el.offsetHeight };
    }
    setSizes((prev) => {
      let changed = false;
      for (const [id, s] of Object.entries(found)) {
        const p = prev[id];
        if (!p || p.w !== s.w || p.h !== s.h) changed = true;
      }
      return changed ? { ...prev, ...found } : prev;
    });
  }, []);
  const register = useCallback(
    (id: string, el: HTMLDivElement | null) => {
      const old = els.current.get(id);
      if (old && old !== el) ro.current?.unobserve(old);
      if (!el) {
        els.current.delete(id);
        return;
      }
      els.current.set(id, el);
      if (!ro.current && typeof ResizeObserver !== 'undefined') {
        ro.current = new ResizeObserver((entries) => measure(entries.map((e) => e.target as HTMLDivElement)));
      }
      if (ro.current) ro.current.observe(el);
      else measure([el]);
    },
    [measure],
  );
  useEffect(() => () => ro.current?.disconnect(), []);

  // ---- drag state (re-renders only memoised items whose props change) ----
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const raf = useRef<number | undefined>(undefined);

  const rectOf = useCallback(
    (id: string): Rect | undefined => {
      const it = allItems[id];
      const s = sizes[id];
      if (!it || !s) return undefined;
      if (drag && drag.id === id) return { x: drag.x, y: drag.y, ...s };
      return { x: it.x, y: it.y, ...s };
    },
    [allItems, sizes, drag],
  );

  const aside = useMemo(() => setAside(graph, allItems), [graph, allItems]);
  const stats = useMemo(() => {
    const m = new Map<string, ItemStats>();
    for (const it of items) m.set(it.id, statsFor(graph, allItems, aside, it.id));
    return m;
  }, [items, graph, allItems, aside]);
  const edgeKind = useMemo(() => edgeKindFor(graph, allItems), [graph, allItems]);

  // A + in the middle of each line of the selected item, to put a new item in between.
  const inserts = useMemo(() => {
    if (!selectedId) return [];
    const out: { from: string; to: string; x: number; y: number }[] = [];
    for (const e of edges) {
      if (e.from !== selectedId && e.to !== selectedId) continue;
      const a = rectOf(e.from);
      const b = rectOf(e.to);
      if (!a || !b) continue;
      // The middle of the line, or the nearest free spot along it: never on an item or on another +.
      // First look for a spot clear of every item; failing that, one that may overlap an item's edge.
      const free = (pad: number) => (m: Point) =>
        !out.some((o) => Math.hypot(o.x - m.x, o.y - m.y) < 30) &&
        !items.some((it) => {
          const r = rectOf(it.id);
          return r && m.x > r.x - pad && m.x < r.x + r.w + pad && m.y > r.y - pad && m.y < r.y + r.h + pad;
        });
      const spots = INSERT_AT.map((t) => edgePointAt(a, b, t));
      const m = spots.find(free(12)) ?? spots.find(free(-8));
      if (m) out.push({ from: e.from, to: e.to, x: m.x, y: m.y });
    }
    return out;
  }, [selectedId, edges, items, rectOf]);

  const related = useMemo(
    () => (selectedId ? new Set([selectedId, ...parents(graph, selectedId), ...children(graph, selectedId)]) : null),
    [graph, selectedId],
  );

  // ---- fit on first show of each page, once fonts and sizes are ready ----
  const [fontsReady, setFontsReady] = useState(() => typeof document === 'undefined' || !document.fonts);
  useEffect(() => {
    if (fontsReady) return;
    let alive = true;
    void document.fonts.ready.then(() => alive && setFontsReady(true));
    return () => {
      alive = false;
    };
  }, [fontsReady]);

  const fitNow = useCallback(
    (animate: boolean) => {
      const stage = stageRef.current;
      if (!stage) return;
      const rects = cb.current.items.map((it) => rectOf(it.id)).filter((r): r is Rect => Boolean(r));
      setView(fitView(rects, { w: stage.clientWidth, h: stage.clientHeight }), animate);
    },
    [rectOf, setView],
  );

  const fittedPage = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (fittedPage.current === pageId || !fontsReady) return;
    if (!items.every((it) => sizes[it.id])) return;
    fittedPage.current = pageId;
    fitNow(false);
  }, [pageId, items, sizes, fontsReady, fitNow]);

  useImperativeHandle(
    ref,
    () => ({
      fit: (animate = true) => fitNow(animate),
      focus: (id) => {
        const stage = stageRef.current;
        const it = allItems[id];
        if (!stage || !it) return;
        const r = rectOf(id) ?? { x: it.x, y: it.y, w: 150, h: 60 };
        setView(focusView(view.current, r, stage.clientWidth, stage.clientHeight * 0.38), true);
      },
      sizeOf: (id) => sizes[id],
    }),
    [fitNow, allItems, rectOf, setView, sizes],
  );

  // ---- gestures ----
  const [hint, setHint] = useState(true);
  const pts = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture | null>(null);
  const pinch = useRef<Pinch | null>(null);

  const flushDrag = useCallback(() => {
    raf.current = undefined;
    setDrag(dragRef.current);
  }, []);

  const commitDrag = useCallback(() => {
    if (raf.current !== undefined) cancelAnimationFrame(raf.current);
    raf.current = undefined;
    const d = dragRef.current;
    dragRef.current = null;
    if (!d) return;
    setDrag(d);
    void cb.current.onMove(d.id, d.x, d.y).finally(() => {
      if (!dragRef.current) setDrag(null);
    });
  }, []);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const target = e.target as Element;
    if (target.closest('.lb-strip, .lb-fab')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Not an active pointer (e.g. synthetic events): gestures still work without capture.
    }
    if (hint) setHint(false);
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 1) {
      stopGlide();
      const nodeEl = target.closest<HTMLElement>('[data-lb-id]');
      const node = nodeEl?.dataset.lbId ?? null;
      const it = node ? allItems[node] : undefined;
      gesture.current = {
        x: e.clientX,
        y: e.clientY,
        tx: view.current.tx,
        ty: view.current.ty,
        target,
        node: it ? node : null,
        nx: it?.x ?? 0,
        ny: it?.y ?? 0,
        moved: false,
      };
    } else if (pts.current.size === 2) {
      commitDrag();
      const [a, b] = [...pts.current.values()] as [Point, Point];
      const { k, tx, ty } = view.current;
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, k, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, tx, ty };
      gesture.current = null;
    }
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pts.current.has(e.pointerId)) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const stage = stageRef.current;
    if (!stage) return;
    const r = stage.getBoundingClientRect();
    const p = pinch.current;
    if (pts.current.size >= 2 && p) {
      const [a, b] = [...pts.current.values()] as [Point, Point];
      const k = clampZoom((p.k * Math.hypot(a.x - b.x, a.y - b.y)) / p.d);
      const wx = (p.mx - r.left - p.tx) / p.k;
      const wy = (p.my - r.top - p.ty) / p.k;
      view.current = { k, tx: (a.x + b.x) / 2 - r.left - wx * k, ty: (a.y + b.y) / 2 - r.top - wy * k };
      applyView();
      return;
    }
    const g = gesture.current;
    if (!g) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (!g.moved && Math.hypot(dx, dy) > TAP_SLOP) g.moved = true;
    if (!g.moved) return;
    if (g.node) {
      const k = view.current.k;
      dragRef.current = { id: g.node, x: Math.round(g.nx + dx / k), y: Math.round(g.ny + dy / k) };
      if (raf.current === undefined) raf.current = requestAnimationFrame(flushDrag);
    } else {
      view.current = { ...view.current, tx: g.tx + dx, ty: g.ty + dy };
      applyView();
    }
  };

  const tap = (target: Element | null) => {
    const ins = target?.closest<HTMLElement>('[data-lb-ins]');
    if (ins) {
      cb.current.onInsert(ins.dataset.lbFrom ?? '', ins.dataset.lbTo ?? '');
      return;
    }
    const node = target?.closest<HTMLElement>('[data-lb-id]');
    const id = node?.dataset.lbId;
    if (!id) {
      cb.current.onBackground();
      return;
    }
    const row = target?.closest<HTMLElement>('[data-lb-act="row"]');
    if (row?.dataset.lbRow) cb.current.onToggleRow(id, row.dataset.lbRow);
    else if (target?.closest('[data-lb-act="check"]')) cb.current.onToggle(id);
    else cb.current.onOpen(id);
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pts.current.has(e.pointerId)) return;
    pts.current.delete(e.pointerId);
    if (pts.current.size === 0) {
      const g = gesture.current;
      if (g) {
        if (!g.moved && e.type === 'pointerup') tap(g.target);
        else if (g.node) commitDrag();
      }
      gesture.current = null;
      pinch.current = null;
    } else if (pts.current.size === 1) {
      const [p] = [...pts.current.values()] as [Point];
      gesture.current = { x: p.x, y: p.y, tx: view.current.tx, ty: view.current.ty, target: null, node: null, nx: 0, ny: 0, moved: true };
      pinch.current = null;
    }
  };

  // Keyboard: Enter/Space on an item opens it; keyboard "click" on a checkbox toggles it.
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const el = e.target as HTMLElement;
    if ((e.key === 'Enter' || e.key === ' ') && el.dataset.lbId) {
      e.preventDefault();
      cb.current.onOpen(el.dataset.lbId);
    }
  };
  const onClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (e.detail !== 0) return;
    const t = e.target as Element;
    const ins = t.closest<HTMLElement>('[data-lb-ins]');
    if (ins) {
      cb.current.onInsert(ins.dataset.lbFrom ?? '', ins.dataset.lbTo ?? '');
      return;
    }
    const id = t.closest<HTMLElement>('[data-lb-id]')?.dataset.lbId;
    const row = t.closest<HTMLElement>('[data-lb-act="row"]');
    if (id && row?.dataset.lbRow) cb.current.onToggleRow(id, row.dataset.lbRow);
    else if (id && t.closest('[data-lb-act="check"]')) cb.current.onToggle(id);
  };

  // Wheel / trackpad zoom (needs a non-passive listener to stop page zoom).
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      stopGlide();
      const r = stage.getBoundingClientRect();
      const v = view.current;
      const nextK = v.k * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
      view.current = zoomAt(v, e.clientX - r.left, e.clientY - r.top, nextK);
      applyView();
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, [applyView, stopGlide]);

  useLayoutEffect(applyView, [applyView]);

  const addGoal = () => {
    const stage = stageRef.current;
    if (!stage) return;
    const c = toWorld(view.current, { x: stage.clientWidth / 2, y: stage.clientHeight / 2 });
    cb.current.onAddGoal({ x: Math.round(c.x - 80), y: Math.round(c.y - 30) });
  };

  const used = COLORS.filter((c) => legend[c.id]?.trim());

  return (
    <div
      ref={stageRef}
      className="lb-stage"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
      onClick={onClick}
    >
      <div ref={worldRef} className="lb-world">
        <Edges edges={edges} rectOf={rectOf} selectedId={selectedId} related={related} kindOf={edgeKind} />
        {items.map((it) => {
          const d = drag && drag.id === it.id ? drag : null;
          return (
            <ItemView
              key={it.id}
              item={it}
              x={d ? d.x : it.x}
              y={d ? d.y : it.y}
              stats={stats.get(it.id) ?? { done: 0, total: 0, isDone: it.done }}
              selected={it.id === selectedId}
              dimmed={Boolean(related && !related.has(it.id))}
              dragging={Boolean(d)}
              register={register}
            />
          );
        })}
        {!drag &&
          inserts.map((m) => (
            <button
              key={`${m.from}>${m.to}`}
              type="button"
              className="lb-ins"
              data-lb-ins=""
              data-lb-from={m.from}
              data-lb-to={m.to}
              aria-label={`Add something between ${allItems[m.from]?.title} and ${allItems[m.to]?.title}`}
              style={{ transform: `translate(${m.x}px, ${m.y}px)` }}
            >
              <PlusIcon size={16} strokeWidth={2.6} />
            </button>
          ))}
      </div>

      <div className="lb-strip" aria-label="Colour meanings" role="group">
        {used.length ? (
          used.map((c) => (
            <button key={c.id} type="button" className={`lb-legchip lb-c-${c.id}`} onClick={props.onLegend}>
              <i aria-hidden="true" />
              {legend[c.id]?.trim()}
            </button>
          ))
        ) : (
          <button type="button" className="lb-legchip lb-legchip--empty" onClick={props.onLegend}>
            + Say what colours mean
          </button>
        )}
      </div>

      {hint && !sheetOpen && (
        <p className="lb-hint">Drag boxes to move them, drag the background to pan, pinch to zoom, tap to open.</p>
      )}

      {!sheetOpen && (
        <div className="lb-fab">
          <button type="button" className="lb-fab__btn" aria-label="Fit the whole page on screen" onClick={() => fitNow(true)}>
            <FitIcon />
          </button>
          <button type="button" className="lb-fab__btn lb-fab__btn--add" aria-label="Add a new goal" onClick={addGoal}>
            <PlusIcon />
          </button>
        </div>
      )}
    </div>
  );
}
