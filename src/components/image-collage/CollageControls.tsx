import localStyles from "./CollageControls.module.css";
import shared from "../ui/Shared.module.css";
import type { CollagePattern } from "../../lib/image-collage";
export function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={localStyles.button}
      aria-label={label}
      title={label}
    >
      {children}
    </button>
  );
}

export function SegmentedControl({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  return (
    <div role="group" aria-label={label}>
      <div className={localStyles.options}>
        {options.map((option) => (
          <button
            key={option.value}
            aria-pressed={value === option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={`${localStyles.option} ${
              value === option.value ? localStyles.selected : localStyles.idle
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function SliderField({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className={localStyles.slider}>
      <span className={shared.labelRow}>
        <span>{label}</span>
        <span className={shared.value}>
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
        className={`${localStyles.range} ${shared.control}`}
      />
    </label>
  );
}
const patterns = [
  {
    value: "auto",
    label: "Auto",
    rows: [
      [2, 1],
      [1, 2],
    ],
  },
  {
    value: "grid",
    label: "Grid",
    rows: [
      [1, 1],
      [1, 1],
    ],
  },
  { value: "feature", label: "Feature", rows: [[1], [1, 1, 1]] },
  { value: "rows", label: "Rows", rows: [[1], [1], [1]] },
] as const;

export function PatternPicker({
  value,
  onChange,
}: {
  value: CollagePattern;
  onChange: (pattern: CollagePattern) => void;
}) {
  return (
    <div className={localStyles.patterns} role="group" aria-label="Layout">
      {patterns.map((pattern) => (
        <button
          type="button"
          key={pattern.value}
          aria-pressed={pattern.value === value}
          onClick={() => onChange(pattern.value)}
        >
          <span aria-hidden="true" className={localStyles.diagram}>
            {pattern.rows.map((row, i) => (
              <span
                key={i}
                style={{ flex: pattern.value === "feature" && i === 0 ? 2 : 1 }}
              >
                {row.map((weight, j) => (
                  <span key={j} style={{ flex: weight }} />
                ))}
              </span>
            ))}
          </span>
          {pattern.label}
        </button>
      ))}
    </div>
  );
}
