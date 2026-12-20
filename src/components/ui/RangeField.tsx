import localStyles from "./RangeField.module.css";
import shared from "./Shared.module.css";
export function RangeField({
  label,
  value,
  min,
  max,
  step = 1,
  className,
  valueClassName,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  className?: string;
  valueClassName?: string;
  unit: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className={className ?? localStyles.slider}>
      <span className={className ? shared.toolbar : shared.labelRow}>
        <span className={className ? shared.label : undefined}>{label}</span>
        <span className={valueClassName ?? shared.value}>
          {value}
          {unit}
        </span>
      </span>
      <input
        type="range"
        aria-label={label}
        style={
          {
            "--progress": `${(100 * (value - min)) / (max - min)}%`,
          } as React.CSSProperties
        }
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className={
          className ? undefined : `${localStyles.range} ${shared.control}`
        }
      />
    </label>
  );
}
