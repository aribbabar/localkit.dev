import type { CollagePattern } from "../../lib/image-collage";
import localStyles from "./CollageControls.module.css";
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
