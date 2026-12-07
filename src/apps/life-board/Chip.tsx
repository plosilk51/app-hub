import { CrossIcon } from '../../core/ui';
import type { Item } from './types';

interface Props {
  item: Item;
  done: boolean;
  onOpen: () => void;
  onRemove: () => void;
}

/** A tinted link to another item, with a ✕ that disconnects it. */
export function Chip({ item, done, onOpen, onRemove }: Props) {
  return (
    <span className={`lb-chip lb-c-${item.color} ${done ? 'lb-done' : ''}`}>
      <button type="button" className="lb-chip__go" onClick={onOpen}>
        {done && <span className="sr-only">Done: </span>}
        {item.title}
      </button>
      <button type="button" className="lb-chip__rm" aria-label={`Disconnect ${item.title}`} onClick={onRemove}>
        <CrossIcon size={16} />
      </button>
    </span>
  );
}
