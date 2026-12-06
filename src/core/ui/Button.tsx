import type { ButtonHTMLAttributes } from 'react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'dark';
  block?: boolean;
}

/** Standard button. Always ≥ 48px tall. */
export function Button({ variant = 'primary', block, className = '', type = 'button', ...rest }: ButtonProps) {
  return <button type={type} className={`ui-btn ui-btn--${variant} ${block ? 'ui-btn--block' : ''} ${className}`} {...rest} />;
}

/** Square 48px icon-only button. Always pass an aria-label. */
export function IconButton({ className = '', type = 'button', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { 'aria-label': string }) {
  return <button type={type} className={`ui-iconbtn ${className}`} {...rest} />;
}
