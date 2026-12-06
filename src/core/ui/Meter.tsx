export interface MeterProps {
  /** 0..1 */
  value: number;
  label?: string;
}

/** Thin horizontal progress meter (e.g. mastery %). */
export function Meter({ value, label }: MeterProps) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div className="ui-meter" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} aria-label={label}>
      <div className="ui-meter__fill" style={{ width: `${pct}%` }} />
    </div>
  );
}
