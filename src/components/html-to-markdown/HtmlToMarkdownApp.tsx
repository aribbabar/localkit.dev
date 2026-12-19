import shared from "../ui/Shared.module.css";
import styles from "./HtmlToMarkdownApp.module.css";
import { useRestorePreferences } from "../../hooks/useRestorePreferences";
import { useState, useCallback, useRef, useEffect } from "react";
import {
  convertHtmlToMarkdown,
  DEFAULT_OPTIONS,
  type HtmlToMdOptions,
} from "../../lib/html-to-markdown";

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const STORAGE_KEY = "localkit:html-to-markdown";

function loadOptions(): HtmlToMdOptions {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_OPTIONS;
    return { ...DEFAULT_OPTIONS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_OPTIONS;
  }
}

function saveOptions(options: HtmlToMdOptions) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(options));
  } catch {
    // Storage full or unavailable
  }
}

const SAMPLE_HTML = `<h1>Hello, World!</h1>
<p>This is a <strong>sample</strong> HTML document with <em>formatting</em>.</p>

<h2>Features</h2>
<ul>
  <li>Bold and italic text</li>
  <li><a href="https://example.com">Links</a></li>
  <li>Tables and lists</li>
</ul>

<table>
  <thead>
    <tr><th>Feature</th><th>Supported</th></tr>
  </thead>
  <tbody>
    <tr><td>GFM tables</td><td>Yes</td></tr>
    <tr><td>Strikethrough</td><td>Yes</td></tr>
    <tr><td>Task lists</td><td>Yes</td></tr>
  </tbody>
</table>

<blockquote>Paste or upload your HTML to convert it to clean Markdown.</blockquote>`;

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function HtmlToMarkdownApp() {
  const saved = DEFAULT_OPTIONS;

  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [options, setOptions] = useState<HtmlToMdOptions>(saved);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Persist options
  const preferencesReady = useRestorePreferences(loadOptions, (value) => {
    setOptions(value);
  });
  useEffect(() => {
    if (!preferencesReady) return;
    saveOptions(options);
  }, [preferencesReady, options]);

  /* ── Actions ──────────────────────────────────────────────────── */

  const handleConvert = useCallback(() => {
    if (!input.trim()) return;
    setError(null);
    try {
      const result = convertHtmlToMarkdown(input, options);
      setOutput(result);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
      setOutput("");
    }
  }, [input, options]);

  const handleCopy = useCallback(() => {
    if (!output) return;
    navigator.clipboard.writeText(output).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }, [output]);

  const handleDownload = useCallback(() => {
    if (!output) return;
    const blob = new Blob([output], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "converted.md";
    a.click();
    URL.revokeObjectURL(url);
  }, [output]);

  const handleFileUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        setInput(reader.result as string);
        setOutput("");
        setError(null);
      };
      reader.readAsText(file);
      e.target.value = "";
    },
    [],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        handleConvert();
      }
    },
    [handleConvert],
  );

  const updateOption = useCallback(
    <K extends keyof HtmlToMdOptions>(key: K, value: HtmlToMdOptions[K]) => {
      setOptions((prev) => ({ ...prev, [key]: value }));
    },
    [],
  );

  /* ── Render ───────────────────────────────────────────────────── */

  return (
    <div className={shared.fields}>
      {/* ── Options toggle ────────────────────────────────────────── */}
      <button
        onClick={() => setShowOptions((v) => !v)}
        className={styles.optionsButton}
      >
        <svg
          className={`${styles.chevron} ${showOptions ? styles.expanded : ""}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M8.25 4.5l7.5 7.5-7.5 7.5"
          />
        </svg>
        Conversion options
        <span className={styles.badge}>Turndown</span>
      </button>

      {showOptions && (
        <div className={styles.panel}>
          <div className={styles.settings}>
            {/* Toggle options */}
            <ToggleOption
              label="Strip Styles"
              checked={options.stripStyles}
              onChange={(v) => updateOption("stripStyles", v)}
            />
            <ToggleOption
              label="Strip Scripts"
              checked={options.stripScripts}
              onChange={(v) => updateOption("stripScripts", v)}
            />
            <ToggleOption
              label="Strip Images"
              checked={options.stripImages}
              onChange={(v) => updateOption("stripImages", v)}
            />
            <ToggleOption
              label="GFM Support"
              checked={options.enableGfm}
              onChange={(v) => updateOption("enableGfm", v)}
            />
            <ToggleOption
              label="Preserve Line Breaks"
              checked={options.preserveLineBreaks}
              onChange={(v) => updateOption("preserveLineBreaks", v)}
            />

            {/* Select options */}
            <SelectOption
              label="Heading Style"
              value={options.headingStyle}
              options={[
                { value: "atx", label: "ATX (#)" },
                { value: "setext", label: "Setext (underline)" },
              ]}
              onChange={(v) =>
                updateOption(
                  "headingStyle",
                  v as HtmlToMdOptions["headingStyle"],
                )
              }
            />
            <SelectOption
              label="Bullet Marker"
              value={options.bulletListMarker}
              options={[
                { value: "-", label: "Dash (-)" },
                { value: "*", label: "Asterisk (*)" },
                { value: "+", label: "Plus (+)" },
              ]}
              onChange={(v) =>
                updateOption(
                  "bulletListMarker",
                  v as HtmlToMdOptions["bulletListMarker"],
                )
              }
            />
            <SelectOption
              label="Code Blocks"
              value={options.codeBlockStyle}
              options={[
                { value: "fenced", label: "Fenced (```)" },
                { value: "indented", label: "Indented" },
              ]}
              onChange={(v) =>
                updateOption(
                  "codeBlockStyle",
                  v as HtmlToMdOptions["codeBlockStyle"],
                )
              }
            />
            <SelectOption
              label="Link Style"
              value={options.linkStyle}
              options={[
                { value: "inlined", label: "Inline [text](url)" },
                { value: "referenced", label: "Referenced [text][1]" },
              ]}
              onChange={(v) =>
                updateOption("linkStyle", v as HtmlToMdOptions["linkStyle"])
              }
            />
          </div>
        </div>
      )}

      {/* ── Input ─────────────────────────────────────────────────── */}
      <div>
        <div className={shared.fieldHeader}>
          <label className={shared.label}>HTML Input</label>
          <button
            onClick={() => fileInputRef.current?.click()}
            className={styles.sample}
          >
            <svg
              className={shared.smallIcon}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
              />
            </svg>
            Upload .html
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".html,.htm"
            onChange={handleFileUpload}
            className={shared.hidden}
          />
        </div>
        <textarea
          ref={inputRef}
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setCopied(false);
          }}
          onKeyDown={handleKeyDown}
          placeholder={SAMPLE_HTML}
          rows={12}
          className={styles.editor}
        />
      </div>

      {/* ── Convert button ────────────────────────────────────────── */}
      <button
        onClick={handleConvert}
        disabled={!input.trim()}
        className={styles.convert}
      >
        <svg
          className={shared.icon}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M19.5 13.5L12 21m0 0l-7.5-7.5M12 21V3"
          />
        </svg>
        Convert to Markdown
        <span className={styles.shortcut}>Ctrl+Enter</span>
      </button>

      {/* ── Error ─────────────────────────────────────────────────── */}
      {error && <div className={styles.error}>{error}</div>}

      {/* ── Output ────────────────────────────────────────────────── */}
      {output && (
        <div>
          <div className={shared.fieldHeader}>
            <label className={shared.label}>Markdown Output</label>
            <div className={styles.toolbar}>
              <button onClick={handleCopy} className={styles.sample}>
                {copied ? (
                  <>
                    <svg
                      className={styles.icon}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M4.5 12.75l6 6 9-13.5"
                      />
                    </svg>
                    Copied
                  </>
                ) : (
                  <>
                    <svg
                      className={shared.smallIcon}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9.75a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184"
                      />
                    </svg>
                    Copy
                  </>
                )}
              </button>
              <button onClick={handleDownload} className={styles.sample}>
                <svg
                  className={shared.smallIcon}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"
                  />
                </svg>
                Download .md
              </button>
            </div>
          </div>
          <pre className={styles.output}>{output}</pre>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Sub-components                                                     */
/* ------------------------------------------------------------------ */

function ToggleOption({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className={styles.switchLabel}>
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`${styles.switch} ${
          checked ? styles.enabled : shared.inactive
        }`}
      >
        <span
          className={`${styles.thumb} ${
            checked ? styles.thumbOn : shared.thumbOff
          }`}
        />
      </button>
    </label>
  );
}

function SelectOption({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label className={styles.label}>{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={styles.select}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
