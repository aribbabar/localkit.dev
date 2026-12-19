import TextConverterFields from "../ui/TextConverterFields";
import shared from "../ui/Shared.module.css";
import styles from "./TitleFormatterApp.module.css";
import { useRestorePreferences } from "../../hooks/useRestorePreferences";
import { useEffect, useState } from "react";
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
  "first-letter": "Capitalize Each Word",
  alt: "Alternate Case",
  toggle: "Toggle Case",
};

export default function TitleFormatterApp() {
  const savedPreferences = DEFAULT_TITLE_FORMATTER_PREFERENCES;
  const [mode, setMode] = useState<TitleFormatMode>(savedPreferences.mode);
  const [input, setInput] = useState("");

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

  return (
    <TextConverterFields
      id="title"
      mode={mode}
      input={input}
      output={output}
      onInput={setInput}
      inputLabel="Input"
      placeholder="Paste a title or list of titles…"
    >
      <div className={shared.options} role="group" aria-label="Format">
        {TITLE_FORMAT_MODES.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={mode === value}
            onClick={() => setMode(value)}
            className={styles.option}
          >
            {MODE_LABELS[value]}
          </button>
        ))}
      </div>
    </TextConverterFields>
  );
}
