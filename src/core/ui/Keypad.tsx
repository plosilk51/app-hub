import type { PointerEvent, ReactNode } from 'react';
import { BackspaceIcon, ReturnIcon } from './icons';

export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '.' | '-' | 'back' | 'enter';

export interface KeypadProps {
  onKey: (key: KeypadKey) => void;
  /** Show a decimal point key. */
  decimal?: boolean;
  /** Show a minus key. */
  negative?: boolean;
  /** Disable Enter (e.g. while the answer is empty). */
  enterDisabled?: boolean;
}

const ROWS: KeypadKey[][] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
];

/**
 * Big numeric keypad. Fires on pointerdown for speed (no click delay).
 * Pair it with useKeyboardKeys() so a hardware keyboard works too.
 */
export function Keypad({ onKey, decimal, negative, enterDisabled }: KeypadProps) {
  const press = (k: KeypadKey) => (e: PointerEvent) => {
    e.preventDefault();
    if (k === 'enter' && enterDisabled) return;
    onKey(k);
  };
  const key = (k: KeypadKey, content: ReactNode, extra = '', label?: string) => (
    <button
      key={k}
      type="button"
      className={`ui-key ${extra}`}
      onPointerDown={press(k)}
      // keyboard/AT activation fallback (pointerdown handles touch & mouse)
      onClick={(e) => e.detail === 0 && onKey(k)}
      aria-label={label ?? k}
      disabled={k === 'enter' && enterDisabled}
    >
      {content}
    </button>
  );
  return (
    <div className="ui-keypad">
      {(decimal || negative) && (
        <div className="ui-keypad__row">
          {negative ? key('-', '−', 'ui-key--fn', 'minus') : <span />}
          <span />
          {decimal ? key('.', '.', 'ui-key--fn', 'decimal point') : <span />}
        </div>
      )}
      {ROWS.map((row, i) => (
        <div className="ui-keypad__row" key={i}>
          {row.map((k) => key(k, k, 'num'))}
        </div>
      ))}
      <div className="ui-keypad__row">
        {key('back', <BackspaceIcon size={26} />, 'ui-key--fn', 'backspace')}
        {key('0', '0', 'num')}
        {key('enter', <ReturnIcon size={26} />, 'ui-key--enter', 'enter')}
      </div>
    </div>
  );
}
