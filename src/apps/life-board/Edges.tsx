import { memo } from 'react';
import { edgePath, type Rect } from './logic/layout';
import type { Edge } from './types';

interface Props {
  edges: readonly Edge[];
  rectOf: (id: string) => Rect | undefined;
  selectedId: string | null;
  related: Set<string> | null;
}

/** Soft curved lines under the items. */
export const Edges = memo(function Edges({ edges, rectOf, selectedId, related }: Props) {
  return (
    <svg className="lb-edges" aria-hidden="true">
      {edges.map((e) => {
        const a = rectOf(e.from);
        const b = rectOf(e.to);
        if (!a || !b) return null;
        const hl = related && (e.from === selectedId || e.to === selectedId);
        const cls = related ? (hl ? 'lb-line-hl' : 'lb-line-dim') : undefined;
        return <path key={`${e.from}>${e.to}`} className={cls} d={edgePath(a, b)} />;
      })}
    </svg>
  );
});
