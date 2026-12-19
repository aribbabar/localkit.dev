import shared from "../ui/Shared.module.css";
import styles from "./TitleFormatterApp.module.css";
import { useRestorePreferences } from "../../hooks/useRestorePreferences";
import { useCallback, useEffect, useState } from "react";
import {
  TITLE_FORMAT_MODES,
  formatTitle,
  type TitleFormatMode,
} from "../../lib/title-formatting";
import {
  DEFAULT_TITLE_FORMATTER_PREFERENCES,
  loadTitleFormatterPreferences,
  saveTitleFormatterPreferences,
} from "./preferences";

const MODE_LABELS: Record<TitleFormatMode, string> = {
  title: "Title Case",
  sentence: "Sentence case",
  uppercase: "UPPERCASE",
  lowercase: "lowercase",
  "first-letter": "First Letter",
  alt: "AlT cAsE",
  toggle: "tOgGlE cAsE",
};

const SAMPLE_INPUT = "make every title ready for publishing";

export default function TitleFormatterApp() {
  const savedPreferences = DEFAULT_TITLE_FORMATTER_PREFERENCES;
  const [mode, setMode] = useState<TitleFormatMode>(savedPreferences.mode);
  const [input, setInput] = useState(SAMPLE_INPUT);
  const [copied, setCopied] = useState(false);

  const output = formatTitle(input, mode);

  const preferencesReady = useRestorePreferences(
    loadTitleFormatterPreferences,
    (value) => {
      setMode(value.mode);
    },
  );
  useEffect(() => {
    if (!preferencesReady) return;
    saveTitleFormatterPreferences({ mode });
  }, [preferencesReady, mode]);

  const handleModeChange = useCallback((nextMode: TitleFormatMode) => {
    setMode(nextMode);
    setCopied(false);
  }, []);

  const handleCopy = useCallback(() => {
    if (!output) return;
    navigator.clipboard.writeText(output).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }, [output]);

  const handleClear = useCallback(() => {
    setInput("");
    setCopied(false);
  }, []);

  return (
    <div className={shared.fields}>
      <div>
        <label className={styles.label}>Format</label>
        <div className={shared.options}>
          {TITLE_FORMAT_MODES.map((formatMode) => (
            <button
              key={formatMode}
              type="button"
              onClick={() => handleModeChange(formatMode)}
              className={`${styles.option} ${
                mode === formatMode ? styles.active : styles.idle
              }`}
            >
              {MODE_LABELS[formatMode]}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className={styles.header}>
          <label className={shared.label}>Input</label>
          <button
            type="button"
            onClick={handleClear}
            disabled={!input}
            className={styles.action}
          >
            Clear
          </button>
        </div>
        <textarea
          value={input}
          onChange={(event) => {
            setInput(event.target.value);
            setCopied(false);
          }}
          rows={5}
          placeholder="Paste a title, heading, or list of titles..."
          className={styles.input}
          spellCheck={false}
        />
      </div>

      <div>
        <div className={styles.header}>
          <label className={shared.label}>Output</label>
          <button
            type="button"
            onClick={handleCopy}
            disabled={!output}
            className={styles.copy}
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <div className={styles.output}>
          {output || (
            <span className={shared.faint}>
              Formatted title will appear here...
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
