import type { ReactNode } from 'react';
import { BackIcon } from './icons';
import { IconButton } from './Button';

export interface ScreenProps {
  /** Shows a back button on the left when provided. */
  onBack?: () => void;
  backLabel?: string;
  title?: ReactNode;
  /** Right side of the header (e.g. a settings button). */
  right?: ReactNode;
  children: ReactNode;
  /** Pinned to the bottom, above the home indicator (e.g. a keypad or a primary button). */
  footer?: ReactNode;
  /** Remove side padding from content. */
  bleed?: boolean;
  className?: string;
}

/** Full-height, safe-area-aware page layout with an optional header and pinned footer. */
export function Screen({ onBack, backLabel = 'Back', title, right, children, footer, bleed, className = '' }: ScreenProps) {
  const hasHeader = onBack || title || right;
  return (
    <div className={`ui-screen ${className}`}>
      {hasHeader && (
        <header className="ui-screen__header">
          <div className="ui-screen__side">
            {onBack && (
              <IconButton aria-label={backLabel} onClick={onBack}>
                <BackIcon />
              </IconButton>
            )}
          </div>
          <div className="ui-screen__title">{title}</div>
          <div className="ui-screen__side ui-screen__side--right">{right}</div>
        </header>
      )}
      <main className={`ui-screen__body ${bleed ? 'is-bleed' : ''}`}>{children}</main>
      {footer && <footer className="ui-screen__footer">{footer}</footer>}
    </div>
  );
}
