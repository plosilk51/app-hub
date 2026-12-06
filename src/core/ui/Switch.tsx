export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}

/** On/off toggle row with a visible label. */
export function Switch({ checked, onChange, label }: SwitchProps) {
  return (
    <label className="ui-switch">
      <span>{label}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="ui-switch__track" aria-hidden />
    </label>
  );
}
