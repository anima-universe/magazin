import { tidy } from '../format.ts';

type RangeProps = {
  label: string;
  unit: string;
  value: number;
  onChange: (value: number) => void;
  max: number;
  min?: number;
  step?: number;
  disabled?: boolean;
  hint?: string;
};
export function Range({ label, unit, value, onChange, min = 0, max, step = 1, hint, disabled }: RangeProps) {
  return (
    <div class="adjustment">
      <label>
        <span class="spread">
          <span>{label}</span>
          <b>{unit}</b>
        </span>
        <input
          type="range"
          disabled={disabled || max <= min}
          min={min}
          max={max}
          step={step}
          value={value}
          aria-label={label}
          aria-valuetext={unit}
          style={{ '--p': (max > min ? ((value - min) / (max - min)) * 100 : 0) + '%' }}
          onInput={e => onChange(Number(e.currentTarget.value))}
        />
      </label>
      {hint && <small>{tidy(hint)}</small>}
    </div>
  );
}
