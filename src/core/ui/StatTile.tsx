import type { ReactNode } from 'react';

export interface StatTileProps {
  label: string;
  value: ReactNode;
  /** Small line under the value, e.g. a unit or comparison. */
  hint?: ReactNode;
}

/** Label + big serif number. */
export function StatTile({ label, value, hint }: StatTileProps) {
  return (
    <div className="ui-stat">
      <div className="ui-stat__label">{label}</div>
      <div className="ui-stat__value num">{value}</div>
      {hint !== undefined && <div className="ui-stat__hint">{hint}</div>}
    </div>
  );
}
