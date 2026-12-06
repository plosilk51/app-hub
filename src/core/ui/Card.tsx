import type { HTMLAttributes } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  tone?: 'surface' | 'muted' | 'dark';
  padded?: boolean;
}

export function Card({ tone = 'surface', padded = true, className = '', ...rest }: CardProps) {
  return <div className={`ui-card ui-card--${tone} ${padded ? 'ui-card--padded' : ''} ${className}`} {...rest} />;
}
