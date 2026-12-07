import { useEffect, type ReactNode } from 'react';
import { CrossIcon, IconButton } from '../../core/ui';

interface Props {
  label: string;
  onClose: () => void;
  /** Header content left of the close button (title input or heading). */
  head: ReactNode;
  children: ReactNode;
}

/** Bottom sheet: at most 64% high, grab handle, scrolls inside, board stays usable above it. */
export function Sheet({ label, onClose, head, children }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <section className="lb-sheet" aria-label={label}>
      <div className="lb-grab" aria-hidden="true">
        <i />
      </div>
      <div className="lb-sheet__body">
        <div className="lb-sheet__head">
          {head}
          <IconButton aria-label="Close" onClick={onClose}>
            <CrossIcon size={20} />
          </IconButton>
        </div>
        {children}
      </div>
    </section>
  );
}
