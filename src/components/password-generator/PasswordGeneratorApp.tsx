import { ArrowsClockwiseIcon } from "@phosphor-icons/react/dist/ssr/ArrowsClockwise";
import { CheckIcon } from "@phosphor-icons/react/dist/ssr/Check";
import { CopyIcon } from "@phosphor-icons/react/dist/ssr/Copy";
import styles from "./PasswordGeneratorApp.module.css";
import shared from "../ui/Shared.module.css";
import { useEffect, useState, useCallback, useMemo } from "react";

interface Options {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
}

const CHARSETS = {
  uppercase: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  lowercase: "abcdefghijklmnopqrstuvwxyz",
  numbers: "0123456789",
  symbols: "!@#$%^&*()_+-=[]{}|;:,.<>?",
};

function generatePassword(opts: Options): string {
  let pool = "";
  if (opts.uppercase) pool += CHARSETS.uppercase;
  if (opts.lowercase) pool += CHARSETS.lowercase;
  if (opts.numbers) pool += CHARSETS.numbers;
  if (opts.symbols) pool += CHARSETS.symbols;
  if (!pool) return "";

  const arr = new Uint32Array(opts.length);
  crypto.getRandomValues(arr);
  return Array.from(arr, (v) => pool[v % pool.length]).join("");
}

type Strength = "weak" | "medium" | "strong" | "very-strong";

function evaluateStrength(opts: Options): {
  strength: Strength;
  label: string;
} {
  const pools = [
    opts.uppercase,
    opts.lowercase,
    opts.numbers,
    opts.symbols,
  ].filter(Boolean).length;
  if (pools === 0) return { strength: "weak", label: "No characters selected" };

  // Rough entropy: log2(poolSize) * length
  let poolSize = 0;
  if (opts.uppercase) poolSize += 26;
  if (opts.lowercase) poolSize += 26;
  if (opts.numbers) poolSize += 10;
  if (opts.symbols) poolSize += 26;

  const entropy = Math.log2(poolSize) * opts.length;

  if (entropy < 36) return { strength: "weak", label: "Weak" };
  if (entropy < 60) return { strength: "medium", label: "Medium" };
  if (entropy < 80) return { strength: "strong", label: "Strong" };
  return { strength: "very-strong", label: "Very Strong" };
}

const strengthColors: Record<Strength, { bar: string; text: string }> = {
  weak: { bar: styles.weakBar, text: styles.weakLabel },
  medium: { bar: styles.mediumBar, text: styles.mediumLabel },
  strong: { bar: styles.strongBar, text: styles.strongLabel },
  "very-strong": { bar: styles.excellentBar, text: styles.excellentLabel },
};

const strengthWidth: Record<Strength, string> = {
  weak: styles.weakWidth,
  medium: styles.mediumWidth,
  strong: styles.strongWidth,
  "very-strong": shared.control,
};

export default function PasswordGeneratorApp() {
  const [options, setOptions] = useState<Options>({
    length: 16,
    uppercase: true,
    lowercase: true,
    numbers: true,
    symbols: false,
  });
  const [password, setPassword] = useState("");
  useEffect(() => {
    setPassword(generatePassword(options));
    setCopied(false);
  }, [options]);
  const [copied, setCopied] = useState(false);

  const { strength, label } = useMemo(
    () => evaluateStrength(options),
    [options],
  );
  const colors = strengthColors[strength];

  const generate = useCallback(() => {
    const pw = generatePassword(options);
    setPassword(pw);
    setCopied(false);
  }, [options]);

  const updateOption = useCallback(
    <K extends keyof Options>(key: K, value: Options[K]) => {
      setOptions((prev) => {
        const next = { ...prev, [key]: value };
        // Ensure at least one charset is selected
        if (key !== "length") {
          const anySelected =
            next.uppercase || next.lowercase || next.numbers || next.symbols;
          if (!anySelected) return prev;
        }

        return next;
      });
    },
    [],
  );

  const handleCopy = useCallback(() => {
    if (!password) return;
    navigator.clipboard.writeText(password).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }, [password]);

  return (
    <div className={shared.sections}>
      {/* Generated password display */}
      <div className={styles.panel}>
        <div className={shared.progressHeader}>
          <label className={shared.label}>Generated Password</label>
          <div className={shared.actions}>
            <button
              onClick={generate}
              className={styles.generate}
              title="Regenerate"
            >
              <ArrowsClockwiseIcon
                aria-hidden="true"
                className={shared.actionIcon}
              />
              Regenerate
            </button>
            <button
              onClick={handleCopy}
              disabled={!password}
              className={styles.copy}
            >
              {copied ? (
                <>
                  <CheckIcon aria-hidden="true" className={shared.actionIcon} />
                  Copied
                </>
              ) : (
                <>
                  <CopyIcon aria-hidden="true" className={shared.actionIcon} />
                  Copy
                </>
              )}
            </button>
          </div>
        </div>
        <div data-password-output className={styles.password}>
          {password || (
            <span className={shared.faint}>Generating password…</span>
          )}
        </div>

        {/* Strength indicator */}
        <div className={styles.strength}>
          <div className={styles.track}>
            <div
              className={`${styles.fill} ${colors.bar} ${strengthWidth[strength]}`}
            />
          </div>
          <span className={`${styles.label} ${colors.text} ${styles.score}`}>
            {label}
          </span>
        </div>
      </div>

      {/* Options */}
      <div className={styles.settings}>
        {/* Length slider */}
        <div>
          <div className={shared.progressHeader}>
            <label className={styles.lengthLabel}>Password Length</label>
            <span className={styles.length}>{options.length}</span>
          </div>
          <input
            type="range"
            min={4}
            max={128}
            value={options.length}
            onChange={(e) => updateOption("length", Number(e.target.value))}
            className={styles.range}
          />
          <div className={styles.limits}>
            <span>4</span>
            <span>32</span>
            <span>64</span>
            <span>96</span>
            <span>128</span>
          </div>
        </div>

        {/* Character type toggles */}
        <div className={shared.stackSmall}>
          <label className={styles.lengthLabel}>Character Types</label>
          <div className={styles.options}>
            {[
              { key: "uppercase" as const, label: "Uppercase", hint: "A–Z" },
              { key: "lowercase" as const, label: "Lowercase", hint: "a–z" },
              { key: "numbers" as const, label: "Numbers", hint: "0–9" },
              { key: "symbols" as const, label: "Symbols", hint: "!@#$%..." },
            ].map(({ key, label, hint }) => (
              <button
                key={key}
                onClick={() => updateOption(key, !options[key])}
                className={`${styles.option} ${
                  options[key] ? styles.enabled : styles.disabled
                }`}
              >
                <span>{label}</span>
                <code className={styles.example}>{hint}</code>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
