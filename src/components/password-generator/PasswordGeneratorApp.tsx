import { ArrowsClockwiseIcon } from "@phosphor-icons/react/dist/ssr/ArrowsClockwise";
import { CheckIcon } from "@phosphor-icons/react/dist/ssr/Check";
import { CopyIcon } from "@phosphor-icons/react/dist/ssr/Copy";
import { EyeIcon } from "@phosphor-icons/react/dist/ssr/Eye";
import { EyeSlashIcon } from "@phosphor-icons/react/dist/ssr/EyeSlash";
import { useState, useEffect, useRef } from "react";
import { useRestorePreferences } from "../../hooks/useRestorePreferences";
import {
  defaults,
  evaluateStrength,
  generatePassword,
  MIN_LENGTH,
  MAX_LENGTH,
  types,
  type Options,
} from "./password";
import { loadPreferences, savePreferences } from "./preferences";
import styles from "./PasswordGeneratorApp.module.css";

const labels = {
  uppercase: "Uppercase",
  lowercase: "Lowercase",
  numbers: "Numbers",
  symbols: "Symbols",
};
export default function PasswordGeneratorApp() {
  const [options, setOptions] = useState(defaults);
  const [password, setPassword] = useState("");
  const [draft, setDraft] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const revision = useRef(0);

  function generate(next: Options) {
    revision.current++;
    setCopied(false);
    setError("");
    setOptions(next);
    try {
      setPassword(generatePassword(next));
    } catch {
      setPassword("");
      setError("Could not generate a password with Web Crypto.");
    }
  }
  const ready = useRestorePreferences(loadPreferences, generate);
  useEffect(() => {
    if (ready) savePreferences(options);
  }, [ready, options]);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy() {
    const current = revision.current;
    try {
      await navigator.clipboard.writeText(password);
      if (current === revision.current) {
        setCopied(true);
        setError("");
      }
    } catch {
      if (current === revision.current)
        setError(
          "Clipboard access blocked. Select and copy the visible password manually.",
        );
    }
  }

  function setLength(length: number) {
    if (length !== options.length) generate({ ...options, length });
  }
  function commitLength() {
    if (draft !== null && draft !== "")
      setLength(
        Math.max(MIN_LENGTH, Math.min(MAX_LENGTH, Math.round(Number(draft)))),
      );
    setDraft(null);
  }
  const selected = types.filter((key) => options[key]);
  const visibility = options.hidden ? "Show password" : "Hide password";
  const strength = evaluateStrength(options);
  return (
    <div className={styles.tool}>
      <div className={styles.result}>
        <div className={styles.row}>
          <div data-password-output className={styles.password}>
            {password ? (
              options.hidden ? (
                <span aria-label="Password hidden">
                  {"•".repeat(options.length)}
                </span>
              ) : (
                password
              )
            ) : ready ? (
              "Unavailable"
            ) : (
              "Generating password…"
            )}
          </div>
          <div className={styles.actions}>
            <button
              aria-label={visibility}
              title={visibility}
              onClick={() =>
                setOptions({ ...options, hidden: !options.hidden })
              }
            >
              {options.hidden ? <EyeIcon /> : <EyeSlashIcon />}
            </button>
            <button
              title="Regenerate"
              aria-label="Regenerate"
              disabled={!ready}
              onClick={() => generate(options)}
            >
              <ArrowsClockwiseIcon />
            </button>
            <button className={styles.copy} disabled={!password} onClick={copy}>
              {copied ? <CheckIcon /> : <CopyIcon />}
              <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
            </button>
          </div>
        </div>
        {password && (
          <div className={styles.strength} data-strength={strength}>
            <div className={styles.track}>
              <div />
            </div>
            <span>{strength}</span>
          </div>
        )}
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
      </div>
      <div className={styles.settings}>
        <div className={styles.length}>
          <label htmlFor="password-length">Length</label>
          <input
            type="range"
            aria-label="Password length"
            min={MIN_LENGTH}
            max={MAX_LENGTH}
            value={options.length}
            onChange={(e) => setLength(e.currentTarget.valueAsNumber)}
          />
          <input
            type="number"
            inputMode="numeric"
            id="password-length"
            min={MIN_LENGTH}
            max={MAX_LENGTH}
            value={draft ?? options.length}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => {
              const { value, valueAsNumber: n } = e.currentTarget;
              setDraft(value);
              if (Number.isInteger(n) && n >= MIN_LENGTH && n <= MAX_LENGTH)
                setLength(n);
            }}
            onBlur={commitLength}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
          />
        </div>
        <div
          className={styles.options}
          role="group"
          aria-label="Character options"
        >
          {types.map((key) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={options[key]}
                disabled={selected.length === 1 && options[key]}
                onChange={(e) =>
                  generate({ ...options, [key]: e.currentTarget.checked })
                }
              />
              {labels[key]}
            </label>
          ))}
          <label title="Exclude I, l, 1, O, 0, o and |">
            <input
              type="checkbox"
              checked={options.excludeSimilar}
              onChange={(e) =>
                generate({
                  ...options,
                  excludeSimilar: e.currentTarget.checked,
                })
              }
            />
            Exclude similar characters
          </label>
        </div>
      </div>
      <div className={styles.credit}>Powered by Web Crypto</div>
    </div>
  );
}
