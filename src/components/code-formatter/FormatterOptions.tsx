import { useState } from "react";
import styles from "./CodeFormatterApp.module.css";
import {
  CLANG_PRESETS,
  type PrettierUserOptions,
  type ClangUserOptions,
} from "../../lib/formatter";
export function PrettierOptionsPanel({
  options,
  onChange,
}: {
  options: PrettierUserOptions;
  onChange: (opts: PrettierUserOptions) => void;
}) {
  const set = <K extends keyof PrettierUserOptions>(
    key: K,
    val: PrettierUserOptions[K],
  ) => onChange({ ...options, [key]: val });

  return (
    <div className={styles.options}>
      {options.useTabs && (
        <NumberOption
          label="Tab width"
          value={options.tabWidth}
          min={1}
          max={16}
          onChange={(v) => set("tabWidth", v)}
        />
      )}
      <ToggleOption
        label="Semicolons"
        value={options.semi}
        onChange={(v) => set("semi", v)}
      />

      <SelectOption
        label="Trailing Comma"
        value={options.trailingComma}
        options={["all", "es5", "none"]}
        onChange={(v) =>
          set("trailingComma", v as PrettierUserOptions["trailingComma"])
        }
      />
      <ToggleOption
        label="Bracket Spacing"
        value={options.bracketSpacing}
        onChange={(v) => set("bracketSpacing", v)}
      />
      <ToggleOption
        label="Bracket Same Line"
        value={options.bracketSameLine}
        onChange={(v) => set("bracketSameLine", v)}
      />
      <SelectOption
        label="Arrow Parens"
        value={options.arrowParens}
        options={["always", "avoid"]}
        onChange={(v) =>
          set("arrowParens", v as PrettierUserOptions["arrowParens"])
        }
      />
      <SelectOption
        label="Prose Wrap"
        value={options.proseWrap}
        options={["always", "never", "preserve"]}
        onChange={(v) =>
          set("proseWrap", v as PrettierUserOptions["proseWrap"])
        }
      />
      <ToggleOption
        label="Single Attr / Line"
        value={options.singleAttributePerLine}
        onChange={(v) => set("singleAttributePerLine", v)}
      />
      <SelectOption
        label="End of Line"
        value={options.endOfLine}
        options={["lf", "crlf", "cr", "auto"]}
        onChange={(v) =>
          set("endOfLine", v as PrettierUserOptions["endOfLine"])
        }
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  clang-format Options Panel                                         */
/* ------------------------------------------------------------------ */

export function ClangOptionsPanel({
  options,
  onChange,
}: {
  options: ClangUserOptions;
  onChange: (opts: ClangUserOptions) => void;
}) {
  const set = <K extends keyof ClangUserOptions>(
    key: K,
    val: ClangUserOptions[K],
  ) => onChange({ ...options, [key]: val });

  return (
    <div className={styles.options}>
      <SelectOption
        label="Base Style"
        value={options.preset}
        options={[...CLANG_PRESETS]}
        onChange={(v) => set("preset", v as ClangUserOptions["preset"])}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Shared option controls                                             */
/* ------------------------------------------------------------------ */

export function ToggleOption({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className={styles.switchLabel}>
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={value}
        onClick={() => onChange(!value)}
        className={`${styles.switch} ${value ? styles.enabled : styles.disabled}`}
      >
        <span
          className={`${styles.thumb} ${value ? styles.thumbOn : styles.thumbOff}`}
        />
      </button>
    </label>
  );
}

export function NumberOption({
  label,
  value,
  onChange,
  min,
  max,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label>
      <span>{label}</span>
      <input
        type="number"
        value={draft ?? value}
        onBlur={() => setDraft(null)}
        min={min}
        max={max}
        onChange={(e) => {
          setDraft(e.target.value);
          if (e.target.validity.valid && e.target.value)
            onChange(e.target.valueAsNumber);
        }}
      />
    </label>
  );
}

export function SelectOption({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <label>
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}
