import { ArrowsClockwiseIcon } from "@phosphor-icons/react/dist/ssr/ArrowsClockwise";
import { CheckIcon } from "@phosphor-icons/react/dist/ssr/Check";
import { CopyIcon } from "@phosphor-icons/react/dist/ssr/Copy";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import { MinusIcon } from "@phosphor-icons/react/dist/ssr/Minus";
import { PlusIcon } from "@phosphor-icons/react/dist/ssr/Plus";
import { downloadBlob } from "../../lib/files";
import { generateLoremParagraphs } from "./loremParagraphs";
import styles from "./ParagraphGeneratorApp.module.css";
import shared from "../ui/Shared.module.css";
import { useRestorePreferences } from "../../hooks/useRestorePreferences";

import { useEffect, useMemo, useState } from "react";
import {
  DEFAULT_PARAGRAPH_GENERATOR_PREFERENCES,
  MIN_PARAGRAPHS,
  MAX_PARAGRAPHS,
  MIN_SENTENCES,
  MAX_SENTENCES,
  loadParagraphGeneratorPreferences,
  saveParagraphGeneratorPreferences,
  type ParagraphGeneratorPreferences,
  type ParagraphSource,
  type ParagraphTone,
} from "./preferences";

const SOURCE_OPTIONS: Array<{ value: ParagraphSource; label: string }> = [
  { value: "lorem", label: "Lorem ipsum" },
  { value: "faker", label: "Real paragraphs" },
];

const TONE_OPTIONS: Array<{ value: ParagraphTone; label: string }> = [
  { value: "business", label: "Business" },
  { value: "product", label: "Product" },
  { value: "technical", label: "Technical" },
  { value: "everyday", label: "Everyday" },
];

function countWords(value: string) {
  return value.trim().split(/\s+/).filter(Boolean).length;
}

export default function ParagraphGeneratorApp() {
  const [preferences, setPreferences] = useState(
    DEFAULT_PARAGRAPH_GENERATOR_PREFERENCES,
  );
  const [loading, setLoading] = useState(true);
  const [output, setOutput] = useState("");
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const wordCount = useMemo(() => countWords(output), [output]);
  const characterCount = output.length;

  const preferencesReady = useRestorePreferences(
    loadParagraphGeneratorPreferences,
    (value) => {
      setPreferences(value);
    },
  );
  useEffect(() => {
    if (!preferencesReady) return;
    saveParagraphGeneratorPreferences(preferences);
  }, [preferencesReady, preferences]);

  useEffect(() => {
    if (!preferencesReady) return;
    let stale = false;
    async function refresh() {
      setError("");
      setLoading(true);
      setOutput("");
      setCopied(false);
      const paragraphs =
        preferences.source === "lorem"
          ? generateLoremParagraphs(preferences)
          : (await import("./realParagraphs")).generateRealParagraphs(
              preferences,
            );
      if (!stale)
        setOutput(
          paragraphs.join(
            preferences.separator === "blank-line" ? "\n\n" : "\n",
          ),
        );
    }
    void refresh()
      .catch(() => {
        if (!stale)
          setError("Could not load the generator. Choose Regenerate to retry.");
      })
      .finally(() => {
        if (!stale) setLoading(false);
      });
    return () => {
      stale = true;
    };
  }, [preferences, revision, preferencesReady]);
  function updatePreference<K extends keyof ParagraphGeneratorPreferences>(
    key: K,
    value: ParagraphGeneratorPreferences[K],
  ) {
    if (preferences[key] === value) return;
    setPreferences((previous) => ({
      ...previous,
      [key]: value,
    }));
  }

  function generate() {
    setRevision((n) => n + 1);
    setCopied(false);
  }

  function resetToDefaults() {
    setPreferences(DEFAULT_PARAGRAPH_GENERATOR_PREFERENCES);
    generate();
    setCopied(false);
  }

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copyOutput() {
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      setError("");
    } catch {
      setError("Could not copy. Select the text and copy it manually.");
    }
  }
  const real = preferences.source === "faker";
  return (
    <div className={styles.tool}>
      <div className={styles.controls}>
        <div className={styles.source}>
          <div
            className={shared.segments}
            role="group"
            aria-label="Paragraph type"
          >
            {SOURCE_OPTIONS.map(({ value, label }) => (
              <button
                key={value}
                className={styles.option}
                aria-pressed={preferences.source === value}
                onClick={() => updatePreference("source", value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {real && (
          <label className={styles.field + " " + styles.tone}>
            Tone
            <select
              value={preferences.tone}
              onChange={(e) =>
                updatePreference("tone", e.target.value as ParagraphTone)
              }
            >
              {TONE_OPTIONS.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        )}
        <Stepper
          label="Paragraphs"
          value={preferences.paragraphCount}
          min={MIN_PARAGRAPHS}
          max={MAX_PARAGRAPHS}
          onChange={(n) => updatePreference("paragraphCount", n)}
        />
        <Stepper
          label="Sentences each"
          value={preferences.sentencesPerParagraph}
          min={MIN_SENTENCES}
          max={MAX_SENTENCES}
          onChange={(n) => updatePreference("sentencesPerParagraph", n)}
        />
        <label className={styles.field}>
          Spacing
          <select
            value={preferences.separator}
            onChange={(e) =>
              updatePreference(
                "separator",
                e.target.value as ParagraphGeneratorPreferences["separator"],
              )
            }
          >
            <option value="blank-line">Blank line</option>
            <option value="line-break">Single break</option>
          </select>
        </label>
        <label className={styles.headings}>
          <input
            type="checkbox"
            checked={preferences.includeHeadings}
            onChange={(e) =>
              updatePreference("includeHeadings", e.target.checked)
            }
          />
          Headings
        </label>
        <button className={styles.reset} onClick={resetToDefaults}>
          Reset
        </button>
      </div>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <div className={styles.output}>
        <div className={styles.toolbar}>
          <button className={styles.generate} onClick={generate}>
            <ArrowsClockwiseIcon />
            Regenerate
          </button>
          <button
            aria-label="Download text"
            title="Download text (.txt)"
            disabled={!output}
            onClick={() =>
              downloadBlob(
                new Blob([output], { type: "text/plain;charset=utf-8" }),
                "paragraphs.txt",
              )
            }
          >
            <DownloadSimpleIcon />
          </button>
          <button
            className={styles.copy}
            disabled={!output}
            onClick={copyOutput}
          >
            {copied ? <CheckIcon /> : <CopyIcon />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <textarea
          aria-label="Generated text"
          readOnly={loading}
          aria-busy={loading}
          placeholder={loading ? "Generating…" : undefined}
          value={output}
          onChange={(event) => {
            setOutput(event.target.value);
            setCopied(false);
          }}
          spellCheck={false}
          className={styles.text}
        />
      </div>
      <div className={styles.status}>
        <span>
          {wordCount} {wordCount === 1 ? "word" : "words"} · {characterCount}{" "}
          {characterCount === 1 ? "character" : "characters"}
        </span>
        {real && <span>Powered by Faker</span>}
      </div>
    </div>
  );
}

function Stepper({
  label,
  min,
  max,
  value,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  value: number;
  onChange: (n: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  function commit() {
    if (draft !== null && draft !== "")
      onChange(Math.max(min, Math.min(max, Math.round(Number(draft)))));
    setDraft(null);
  }
  return (
    <div className={styles.field}>
      <span>{label}</span>
      <div className={styles.stepper}>
        <button
          aria-label={"Decrease " + label.toLowerCase()}
          disabled={value <= min}
          onClick={() => onChange(value - 1)}
        >
          <MinusIcon />
        </button>
        <input
          type="number"
          inputMode="numeric"
          aria-label={label}
          min={min}
          max={max}
          value={draft ?? value}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            const { value: next, valueAsNumber: n } = e.currentTarget;
            setDraft(next);
            if (Number.isInteger(n) && n >= min && n <= max) onChange(n);
          }}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
        />
        <button
          aria-label={"Increase " + label.toLowerCase()}
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
        >
          <PlusIcon />
        </button>
      </div>
    </div>
  );
}
