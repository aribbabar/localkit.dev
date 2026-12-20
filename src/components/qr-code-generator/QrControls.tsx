import { useState } from "react";
import type { QrCornerDotType } from "./preferences";
import shared from "../ui/Shared.module.css";
import styles from "./QrCodeGenerator.module.css";
export function Choices<T extends string>({
  label,
  options,
  value,
  change,
}: {
  label: string;
  options: Array<{ value: T; label: string; detail?: string }>;
  value: T;
  change: (v: T) => void;
}) {
  return (
    <div className={styles.field}>
      <span className={shared.label}>{label}</span>
      <div className={styles.choices} role="group" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.value}
            className={styles.choice}
            aria-pressed={option.value === value}
            onClick={() => change(option.value)}
          >
            {option.detail ? (
              <>
                <span className={styles.long}>{option.label}</span>
                <span className={styles.short}>{option.value}</span>
                <span className={styles.detail}>{option.detail}</span>
              </>
            ) : (
              option.label
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ShapeIcon({
  kind,
  value,
}: {
  kind: string;
  value: QrCornerDotType;
}) {
  return (
    <span
      aria-hidden="true"
      className={styles.symbol}
      data-kind={kind}
      data-shape={value}
    >
      {Array.from(
        { length: kind === "dotType" ? 4 : value === "dots" ? 9 : 1 },
        (_, i) => (
          <i key={i} />
        ),
      )}
    </span>
  );
}

export function ColorInput({
  label,
  onChange,
  value,
  compact,
}: {
  label: string;
  onChange: (value: string) => void;
  value: string;
  compact?: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <div className={styles.field}>
      {!compact && <span className={shared.label}>{label}</span>}
      <div className={styles.color}>
        <input
          aria-label={label + " color picker"}
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <input
          aria-label={label + " hex value"}
          type="text"
          value={draft ?? value}
          maxLength={7}
          spellCheck={false}
          onChange={(e) => {
            const next = e.target.value;
            setDraft(next);
            if (/^#?[0-9a-f]{6}$/i.test(next))
              onChange(next.startsWith("#") ? next : "#" + next);
          }}
          onBlur={() => setDraft(null)}
        />
      </div>
    </div>
  );
}
