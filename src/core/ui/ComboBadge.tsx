export interface ComboBadgeProps {
  combo: number;
  /** Combo at which the badge turns accent. Default 5. */
  hotAt?: number;
}

/** "×7" streak badge. Neutral below `hotAt`, accent color from `hotAt` up. */
export function ComboBadge({ combo, hotAt = 5 }: ComboBadgeProps) {
  return (
    <div className={`ui-combo num ${combo >= hotAt ? 'is-hot' : ''}`} aria-label={`Combo ${combo}`}>
      ×{combo}
    </div>
  );
}
