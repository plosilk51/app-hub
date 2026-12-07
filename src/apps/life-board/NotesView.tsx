import { Fragment } from 'react';
import { parseNotes, type Inline } from './logic/notes';
import type { Item } from './types';

interface Props {
  text: string;
  resolve: (title: string) => Item | undefined;
  onOpen: (id: string) => void;
}

/** Renders the notes Markdown subset as React elements (never as raw HTML). */
export function NotesView({ text, resolve, onOpen }: Props) {
  const inline = (nodes: Inline[]) =>
    nodes.map((n, i) => {
      if (n.t === 'text') return <Fragment key={i}>{n.text}</Fragment>;
      if (n.t === 'bold') return <strong key={i}>{inline(n.children)}</strong>;
      const target = resolve(n.title);
      return target ? (
        <button key={i} type="button" className="lb-wl" onClick={() => onOpen(target.id)}>
          {n.title}
        </button>
      ) : (
        <span key={i} className="lb-wl lb-wl--miss">
          {n.title}
        </span>
      );
    });
  return (
    <>
      {parseNotes(text).map((b, i) =>
        b.t === 'p' ? (
          <p key={i}>{inline(b.children)}</p>
        ) : (
          <ul key={i}>
            {b.items.map((li, j) => (
              <li key={j}>{inline(li)}</li>
            ))}
          </ul>
        ),
      )}
    </>
  );
}
