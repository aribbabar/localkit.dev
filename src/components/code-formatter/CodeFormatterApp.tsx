import shared from "../ui/Shared.module.css";
import styles from "./CodeFormatterApp.module.css";
import { useRestorePreferences } from "../../hooks/useRestorePreferences";
import { useState, useCallback, useRef, useMemo, useEffect } from "react";
import {
  LANGUAGES,
  THEMES,
  DEFAULT_PRETTIER_OPTIONS,
  DEFAULT_CLANG_OPTIONS,
  CLANG_PRESETS,
  formatCode,
  highlightCode,
  type LanguageDef,
  type PrettierUserOptions,
  type ClangUserOptions,
} from "../../lib/formatter";

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const STORAGE_KEY = "localkit:code-formatter";

interface SavedSettings {
  langId: string;
  themeId: string;
  prettierOpts: PrettierUserOptions;
  clangOpts: ClangUserOptions;
  showLineNumbers: boolean;
  imageBackground: string;
  imagePadding: number;
}

const IMAGE_BACKGROUNDS = [
  {
    id: "gradient-blue",
    label: "Ocean",
    css: "linear-gradient(145deg, #0a2463 0%, #1e6091 50%, #168aad 100%)",
  },
  {
    id: "gradient-purple",
    label: "Nebula",
    css: "linear-gradient(145deg, #2d1b69 0%, #6b21a8 50%, #a855f7 100%)",
  },
  {
    id: "gradient-green",
    label: "Forest",
    css: "linear-gradient(145deg, #1a2e1a 0%, #2d5a27 50%, #4ade80 100%)",
  },
  {
    id: "gradient-sunset",
    label: "Sunset",
    css: "linear-gradient(145deg, #7f1d1d 0%, #c2410c 50%, #f59e0b 100%)",
  },
  {
    id: "gradient-nord",
    label: "Nord",
    css: "linear-gradient(145deg, #2e3440 0%, #3b4252 50%, #434c5e 100%)",
  },
  {
    id: "gradient-rose",
    label: "Rose",
    css: "linear-gradient(145deg, #4c0519 0%, #9f1239 50%, #f43f5e 100%)",
  },
  {
    id: "gradient-cyan",
    label: "Cyan",
    css: "linear-gradient(145deg, #083344 0%, #155e75 50%, #22d3ee 100%)",
  },
  { id: "solid-dark", label: "Dark", css: "#1a1b26" },
  { id: "solid-black", label: "Black", css: "#000000" },
  { id: "solid-white", label: "White", css: "#f8fafc" },
  { id: "transparent", label: "None", css: "transparent" },
] as const;

function loadSettings(): Partial<SavedSettings> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed.langId && !LANGUAGES.find((l) => l.id === parsed.langId)) {
      parsed.langId = undefined;
    }
    if (!THEMES.some((t) => t.id === parsed.themeId))
      parsed.themeId = undefined;
    return parsed;
  } catch {
    return {};
  }
}

function saveSettings(settings: SavedSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage full or unavailable
  }
}

function groupLanguages() {
  const groups = new Map<string, LanguageDef[]>();
  for (const lang of LANGUAGES) {
    const arr = groups.get(lang.group) ?? [];
    arr.push(lang);
    groups.set(lang.group, arr);
  }
  return groups;
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function CodeFormatterApp() {
  const saved = {} as SavedSettings;

  const [langId, setLangId] = useState(saved.langId ?? "javascript");
  const [themeId, setThemeId] = useState(saved.themeId ?? "github-dark");
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [highlightedHtml, setHighlightedHtml] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [formatting, setFormatting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [exportingImage, setExportingImage] = useState(false);
  const [showLineNumbers, setShowLineNumbers] = useState(
    saved.showLineNumbers ?? true,
  );
  const [imageBackground, setImageBackground] = useState(
    saved.imageBackground ?? "gradient-blue",
  );
  const [imagePadding, setImagePadding] = useState(saved.imagePadding ?? 48);

  const [prettierOpts, setPrettierOpts] = useState<PrettierUserOptions>({
    ...DEFAULT_PRETTIER_OPTIONS,
    ...saved.prettierOpts,
  });
  const [clangOpts, setClangOpts] = useState<ClangUserOptions>({
    ...DEFAULT_CLANG_OPTIONS,
    ...saved.clangOpts,
  });

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const imageRef = useRef<HTMLDivElement>(null);
  const grouped = useMemo(groupLanguages, []);
  const lang = LANGUAGES.find((l) => l.id === langId)!;
  const bgDef = IMAGE_BACKGROUNDS.find((b) => b.id === imageBackground)!;

  // Persist settings
  const preferencesReady = useRestorePreferences(loadSettings, (value) => {
    setLangId(value.langId ?? "javascript");
    setThemeId(value.themeId ?? "github-dark");
    setShowLineNumbers(value.showLineNumbers ?? true);
    setImageBackground(value.imageBackground ?? "gradient-blue");
    setImagePadding(value.imagePadding ?? 48);
    setPrettierOpts({ ...DEFAULT_PRETTIER_OPTIONS, ...value.prettierOpts });
    setClangOpts({ ...DEFAULT_CLANG_OPTIONS, ...value.clangOpts });
  });
  useEffect(() => {
    if (!preferencesReady) return;
    saveSettings({
      langId,
      themeId,
      prettierOpts,
      clangOpts,
      showLineNumbers,
      imageBackground,
      imagePadding,
    });
  }, [
    preferencesReady,
    langId,
    themeId,
    prettierOpts,
    clangOpts,
    showLineNumbers,
    imageBackground,
    imagePadding,
  ]);

  // Re-highlight when theme changes and there's output
  useEffect(() => {
    if (!output) return;
    let cancelled = false;
    setHighlightedHtml("");
    highlightCode(output, lang, themeId)
      .then((html) => {
        if (!cancelled) {
          setError(null);
          setHighlightedHtml(html);
        }
      })
      .catch(() => {
        if (!cancelled)
          setError(
            "Highlighting failed. The formatted text is still available.",
          );
      });
    return () => {
      cancelled = true;
    };
  }, [themeId, output, lang]);

  /* ── Actions ──────────────────────────────────────────────────── */

  const handleFormat = useCallback(async () => {
    if (!input.trim()) return;
    setFormatting(true);
    setError(null);
    try {
      const result = await formatCode(input, lang, prettierOpts, clangOpts);
      setOutput(result);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
      setOutput("");
      setHighlightedHtml("");
    } finally {
      setFormatting(false);
    }
  }, [input, lang, prettierOpts, clangOpts]);

  const handleCopy = useCallback(() => {
    if (!output) return;
    navigator.clipboard.writeText(output).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }, [output]);

  const handleDownload = useCallback(() => {
    if (!output) return;
    const blob = new Blob([output], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const ext = lang.filename?.split(".").pop() ?? "txt";
    a.download = `formatted.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  }, [output, lang]);

  const handleDownloadImage = useCallback(async () => {
    if (!imageRef.current || !output) return;
    setExportingImage(true);
    try {
      const { toPng } = await import("html-to-image");
      const dataUrl = await toPng(imageRef.current, {
        pixelRatio: 2,
        skipAutoScale: true,
      });
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `code-${lang.id}.png`;
      a.click();
    } catch (err) {
      console.error("Image export failed:", err);
    } finally {
      setExportingImage(false);
    }
  }, [output, lang.id]);

  const handleLangChange = useCallback(
    (id: string) => {
      const newLang = LANGUAGES.find((l) => l.id === id)!;
      setLangId(id);
      setOutput("");
      setHighlightedHtml("");
      setError(null);
      if (!input.trim()) {
        setInput(newLang.placeholder);
      }
    },
    [input],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Tab") {
        e.preventDefault();
        const ta = e.currentTarget;
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        const indent =
          lang.engine === "prettier" && !prettierOpts.useTabs
            ? " ".repeat(prettierOpts.tabWidth)
            : "\t";
        const newVal =
          ta.value.substring(0, start) + indent + ta.value.substring(end);
        setInput(newVal);
        requestAnimationFrame(() => {
          ta.selectionStart = ta.selectionEnd = start + indent.length;
        });
      }
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        handleFormat();
      }
    },
    [handleFormat, lang.engine, prettierOpts.useTabs, prettierOpts.tabWidth],
  );

  /* ── Render ───────────────────────────────────────────────────── */

  return (
    <div className={shared.fields}>
      {/* ── Language + Theme selectors ────────────────────────────── */}
      <div className={styles.settings}>
        <div>
          <label className={shared.fieldLabel}>Language</label>
          <select
            value={langId}
            disabled={formatting}
            onChange={(e) => handleLangChange(e.target.value)}
            className={styles.select}
          >
            {[...grouped.entries()].map(([group, langs]) => (
              <optgroup key={group} label={group}>
                {langs.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <div>
          <label className={shared.fieldLabel}>Theme</label>
          <select
            value={themeId}
            onChange={(e) => setThemeId(e.target.value)}
            className={styles.select}
          >
            <optgroup label="Dark">
              {THEMES.filter((t) => t.type === "dark").map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </optgroup>
            <optgroup label="Light">
              {THEMES.filter((t) => t.type === "light").map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </optgroup>
          </select>
        </div>
      </div>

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
        Formatting options
        <span className={styles.badge}>
          {lang.engine === "prettier" ? "Prettier" : "clang-format"}
        </span>
      </button>

      {showOptions && (
        <div className={styles.options}>
          {lang.engine === "prettier" ? (
            <PrettierOptionsPanel
              options={prettierOpts}
              onChange={setPrettierOpts}
            />
          ) : (
            <ClangOptionsPanel options={clangOpts} onChange={setClangOpts} />
          )}
        </div>
      )}

      {/* ── Input ─────────────────────────────────────────────────── */}
      <div>
        <div className={shared.fieldHeader}>
          <label className={shared.label}>Input</label>
          <span className={shared.microcopy}>
            {lang.engine === "prettier" ? "Prettier" : "clang-format"} engine
          </span>
        </div>
        <textarea
          ref={inputRef}
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setCopied(false);
          }}
          onKeyDown={handleKeyDown}
          placeholder={lang.placeholder}
          rows={10}
          className={styles.editor}
          spellCheck={false}
        />
      </div>

      {/* ── Format button ─────────────────────────────────────────── */}
      <div className={shared.row}>
        <button
          onClick={handleFormat}
          disabled={formatting || !input.trim()}
          className={styles.formatButton}
        >
          {formatting ? (
            <>
              <svg className={styles.spinner} fill="none" viewBox="0 0 24 24">
                <circle
                  className={styles.track}
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className={styles.arc}
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
              Formatting...
            </>
          ) : (
            <>
              <svg
                className={shared.icon}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.5}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M17.25 6.75L22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3l-4.5 16.5"
                />
              </svg>
              Format Code
            </>
          )}
        </button>
        <span className={styles.shortcut}>Ctrl + Enter</span>
      </div>

      {/* ── Error ─────────────────────────────────────────────────── */}
      {error && (
        <div className={styles.error}>
          <p className={styles.errorTitle}>Formatting error</p>
          <pre className={styles.message}>{error}</pre>
        </div>
      )}

      {/* ── Output ────────────────────────────────────────────────── */}
      {output && (
        <div>
          <div className={shared.fieldHeader}>
            <label className={shared.label}>Formatted output</label>
            <div className={shared.actions}>
              <button
                onClick={handleDownloadImage}
                disabled={exportingImage || !highlightedHtml}
                className={styles.copyButton}
              >
                <svg
                  className={shared.actionIcon}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909M3.75 21h16.5A2.25 2.25 0 0022.5 18.75V5.25A2.25 2.25 0 0020.25 3H3.75A2.25 2.25 0 001.5 5.25v13.5A2.25 2.25 0 003.75 21z"
                  />
                </svg>
                {exportingImage ? "Exporting..." : "Image"}
              </button>
              <button
                onClick={handleDownload}
                className={styles.downloadButton}
              >
                <svg
                  className={shared.actionIcon}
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
                Download
              </button>
              <button onClick={handleCopy} className={styles.imageButton}>
                {copied ? (
                  <>
                    <svg
                      className={shared.actionIcon}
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
                      className={shared.actionIcon}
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
            </div>
          </div>

          {/* Syntax-highlighted output */}
          <div className={styles.output}>
            {highlightedHtml ? (
              <div dangerouslySetInnerHTML={{ __html: highlightedHtml }} />
            ) : (
              <pre>{output}</pre>
            )}
          </div>

          {/* ── Image Export Settings ─────────────────────────────── */}
          <div className={styles.imagePanel}>
            <p className={shared.label}>Image export settings</p>
            <div className={styles.imageSettings}>
              <ToggleOption
                label="Line Numbers"
                value={showLineNumbers}
                onChange={setShowLineNumbers}
              />
              <NumberOption
                label="Padding"
                value={imagePadding}
                onChange={setImagePadding}
                min={16}
                max={96}
              />
              <div className={styles.wideField}>
                <label className={styles.setting}>
                  <span className={styles.caption}>Background</span>
                  <select
                    value={imageBackground}
                    onChange={(e) => setImageBackground(e.target.value)}
                    className={styles.choice}
                  >
                    {IMAGE_BACKGROUNDS.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {/* ── Carbon-style Preview ──────────────────────────────── */}
            <div className={styles.preview}>
              <div
                ref={imageRef}
                style={{
                  background: bgDef.css,
                  padding: `${imagePadding}px`,
                  minWidth: "fit-content",
                }}
              >
                <div
                  className={styles.frame}
                  style={{ minWidth: "max-content" }}
                >
                  {/* Title bar */}
                  <div
                    className={styles.titleBar}
                    style={{ background: "rgba(0,0,0,0.3)" }}
                  >
                    <span className={styles.closeDot} />
                    <span className={styles.minimizeDot} />
                    <span className={styles.expandDot} />
                    <span className={styles.fileName}>
                      {lang.filename ?? `code.${lang.id}`}
                    </span>
                    <span className={styles.spacer} />
                  </div>

                  {/* Code area */}
                  <CodeImageContent
                    code={output}
                    highlightedHtml={highlightedHtml}
                    showLineNumbers={showLineNumbers}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Code image content (for Carbon-style export)                       */
/* ------------------------------------------------------------------ */

/** Inject line number spans into each shiki `<span class="line">` element. */
function injectLineNumbers(html: string): string {
  let lineNum = 0;
  return html.replace(/<span class="line"/g, () => {
    lineNum++;
    return `<span class="line" data-line="${lineNum}"`;
  });
}

function CodeImageContent({
  code,
  highlightedHtml,
  showLineNumbers,
}: {
  code: string;
  highlightedHtml: string;
  showLineNumbers: boolean;
}) {
  const lineCount = code.split("\n").length;
  const gutterChars = String(lineCount).length;

  const finalHtml = showLineNumbers
    ? injectLineNumbers(highlightedHtml)
    : highlightedHtml;

  return (
    <div
      className={showLineNumbers ? styles.numbered : undefined}
      style={{ "--gutter": gutterChars + "ch" } as React.CSSProperties}
    >
      <div
        className={styles.source}
        dangerouslySetInnerHTML={{ __html: finalHtml }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Prettier Options Panel                                             */
/* ------------------------------------------------------------------ */

function PrettierOptionsPanel({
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
    <div className={styles.imageSettings}>
      <NumberOption
        label="Print Width"
        value={options.printWidth}
        onChange={(v) => set("printWidth", v)}
        min={40}
        max={200}
      />
      <NumberOption
        label="Tab Width"
        value={options.tabWidth}
        onChange={(v) => set("tabWidth", v)}
        min={1}
        max={16}
      />
      <ToggleOption
        label="Use Tabs"
        value={options.useTabs}
        onChange={(v) => set("useTabs", v)}
      />
      <ToggleOption
        label="Semicolons"
        value={options.semi}
        onChange={(v) => set("semi", v)}
      />
      <ToggleOption
        label="Single Quotes"
        value={options.singleQuote}
        onChange={(v) => set("singleQuote", v)}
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

function ClangOptionsPanel({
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
    <div className={styles.imageSettings}>
      <SelectOption
        label="Base Style"
        value={options.preset}
        options={[...CLANG_PRESETS]}
        onChange={(v) => set("preset", v as ClangUserOptions["preset"])}
      />
      <NumberOption
        label="Indent Width"
        value={options.indentWidth}
        onChange={(v) => set("indentWidth", v)}
        min={1}
        max={16}
      />
      <NumberOption
        label="Column Limit"
        value={options.columnLimit}
        onChange={(v) => set("columnLimit", v)}
        min={40}
        max={200}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Shared option controls                                             */
/* ------------------------------------------------------------------ */

function ToggleOption({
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

function NumberOption({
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
  return (
    <label className={styles.setting}>
      <span>{label}</span>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        onChange={(e) => onChange(Number(e.target.value))}
        className={styles.numeric}
      />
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
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <label className={styles.setting}>
      <span className={styles.caption}>{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={styles.choice}
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}
