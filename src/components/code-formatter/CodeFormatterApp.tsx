import { FolderOpenIcon } from "@phosphor-icons/react/dist/ssr/FolderOpen";
import { ClipboardTextIcon } from "@phosphor-icons/react/dist/ssr/ClipboardText";
import { GearSixIcon } from "@phosphor-icons/react/dist/ssr/GearSix";
import { XIcon } from "@phosphor-icons/react/dist/ssr/X";
import Autocomplete from "../ui/Autocomplete";
import Modal from "../ui/Modal";
import { useFileDrop } from "../../hooks/useFileDrop";
import { CheckIcon } from "@phosphor-icons/react/dist/ssr/Check";
import { CircleNotchIcon } from "@phosphor-icons/react/dist/ssr/CircleNotch";
import { CodeIcon } from "@phosphor-icons/react/dist/ssr/Code";
import { CopyIcon } from "@phosphor-icons/react/dist/ssr/Copy";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import shared from "../ui/Shared.module.css";
import styles from "./CodeFormatterApp.module.css";
import { useRestorePreferences } from "../../hooks/useRestorePreferences";
import {
  useLayoutEffect,
  useState,
  useCallback,
  useRef,
  useEffect,
} from "react";
import {
  languageForFile,
  LANGUAGES,
  THEMES,
  DEFAULT_PRETTIER_OPTIONS,
  DEFAULT_CLANG_OPTIONS,
  CLANG_PRESETS,
  formatCode,
  highlightCode,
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

const languageOptions = LANGUAGES.map(({ id, label, group, filename }) => ({
  id,
  label,
  group,
  aliases: [
    id,
    ...(filename && id !== "flow" ? [filename.split(".").pop()!] : []),
  ],
}));
const themeOptions = THEMES.map(({ id, label, type }) => ({
  id,
  label,
  group: type === "dark" ? "Dark" : "Light",
  aliases: [type],
}));

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function CodeFormatterApp() {
  const [langId, setLangId] = useState("javascript");
  const [themeId, setThemeId] = useState("github-dark");
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [highlightedHtml, setHighlightedHtml] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [formatting, setFormatting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [exportingImage, setExportingImage] = useState(false);
  const [showLineNumbers, setShowLineNumbers] = useState(true);
  const [imageBackground, setImageBackground] = useState("gradient-blue");
  const [imagePadding, setImagePadding] = useState(48);

  const [prettierOpts, setPrettierOpts] = useState<PrettierUserOptions>({
    ...DEFAULT_PRETTIER_OPTIONS,
  });
  const [clangOpts, setClangOpts] = useState<ClangUserOptions>({
    ...DEFAULT_CLANG_OPTIONS,
  });

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const imageRef = useRef<HTMLDivElement>(null);
  const lang = LANGUAGES.find((l) => l.id === langId)!;
  const bgDef =
    IMAGE_BACKGROUNDS.find((b) => b.id === imageBackground) ??
    IMAGE_BACKGROUNDS[0];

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

  const [mode, setMode] = useState<"Code" | "Image">("Code");
  const [filename, setFilename] = useState("");
  const [notice, setNotice] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const revision = useRef(0);
  const readId = useRef(0);
  const isPrettier = lang.engine === "prettier";
  const quotes =
    isPrettier &&
    [
      "babel",
      "typescript",
      "flow",
      "vue",
      "angular",
      "html",
      "css",
      "less",
      "scss",
      "yaml",
      "mdx",
      "markdown",
    ].includes(lang.parser ?? "");

  // Invalidate in-flight formatting and exports as well as the visible result.
  useLayoutEffect(() => {
    revision.current++;
    setOutput("");
    setHighlightedHtml("");
    setError(null);
    setFormatting(false);
    setCopied(false);
    setMode("Code");
  }, [input, langId, prettierOpts, clangOpts]);
  function editInput(text: string) {
    readId.current++;
    setNotice("");
    setInput(text);
    if (!text) setFilename("");
  }
  async function readInput(file?: File) {
    const id = ++readId.current;
    try {
      const text = file
        ? await file.text()
        : await navigator.clipboard.readText();
      if (id !== readId.current) return;
      if (file && text.includes("\0")) {
        setNotice("Choose a text file.");
        return;
      }
      const detected = file && languageForFile(file.name);
      if (detected) setLangId(detected);
      setFilename(file?.name ?? "");
      setNotice(
        file && !detected
          ? "Unknown extension. Check the language before formatting."
          : "",
      );
      setInput(text);
      inputRef.current?.focus();
    } catch {
      if (id === readId.current) {
        setNotice(
          file ? "Could not read this file." : "Paste directly into the input.",
        );
        inputRef.current?.focus();
      }
    }
  }
  const drop = useFileDrop((files) => {
    if (files.length !== 1) {
      setNotice("Open one file at a time.");
      return;
    }
    void readInput(files[0]);
  });

  // Fit the image on small screens without rescaling the exported node.
  useLayoutEffect(() => {
    const image = imageRef.current;
    const frame = image?.parentElement;
    const preview = frame?.parentElement;
    if (!image || !frame || !preview) return;
    const fit = () => {
      const scale = Math.min(1, preview.clientWidth / image.offsetWidth);
      frame.style.transform = "scale(" + scale + ")";
      preview.style.height = Math.ceil(image.offsetHeight * scale) + "px";
    };
    let animationFrame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(animationFrame);
      animationFrame = requestAnimationFrame(fit);
    });
    observer.observe(image);
    observer.observe(preview);
    fit();
    return () => {
      cancelAnimationFrame(animationFrame);
      observer.disconnect();
    };
  }, [mode]);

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
    if (!input.trim() || formatting) return;
    const id = revision.current;
    setFormatting(true);
    setError(null);
    try {
      const result = await formatCode(input, lang, prettierOpts, clangOpts);
      if (id === revision.current) setOutput(result);
    } catch (err: unknown) {
      if (id !== revision.current) return;
      setError(err instanceof Error ? err.message : String(err));
      setOutput("");
      setHighlightedHtml("");
    } finally {
      if (id === revision.current) setFormatting(false);
    }
  }, [input, lang, prettierOpts, clangOpts, formatting]);

  const handleCopy = useCallback(() => {
    if (!output) return;
    const id = revision.current;
    navigator.clipboard
      .writeText(output)
      .then(() => {
        if (id !== revision.current) return;
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      })
      .catch(() => {
        if (id === revision.current)
          setError(
            "Copy failed. Select the formatted code and copy it manually.",
          );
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
    const id = revision.current;
    const image = imageRef.current;
    setExportingImage(true);
    try {
      const { toPng } = await import("html-to-image");
      if (image !== imageRef.current || id !== revision.current) return;
      const dataUrl = await toPng(image, {
        pixelRatio: 2,
        skipAutoScale: true,
      });
      if (!dataUrl.startsWith("data:image/png")) throw new Error("Invalid PNG");
      const a = document.createElement("a");
      if (id !== revision.current || image !== imageRef.current) return;
      a.href = dataUrl;
      a.download = `code-${lang.id}.png`;
      a.click();
    } catch {
      if (id === revision.current)
        setError("Image export failed. Try a shorter snippet.");
    } finally {
      setExportingImage(false);
    }
  }, [output, lang.id]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.nativeEvent.isComposing) return;
      if (e.key === "Tab" && !e.shiftKey) {
        e.preventDefault();
        const ta = e.currentTarget;
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        const indent =
          lang.engine === "clang-format"
            ? " ".repeat(clangOpts.indentWidth)
            : prettierOpts.useTabs
              ? "\t"
              : " ".repeat(prettierOpts.tabWidth);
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
    [
      handleFormat,
      clangOpts.indentWidth,
      lang.engine,
      prettierOpts.useTabs,
      prettierOpts.tabWidth,
    ],
  );

  return (
    <div
      className={styles.workspace}
      data-drag={drop.isDragging}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) drop.handleDragOver(e);
      }}
      onDragLeave={drop.handleDragLeave}
      onDrop={(e) => {
        if (e.dataTransfer.files.length) drop.handleDrop(e);
      }}
    >
      <div className={styles.toolbar} data-quotes={quotes}>
        <Autocomplete
          id="formatter-language"
          label="Language"
          className={styles.language}
          value={langId}
          options={languageOptions}
          onChange={(id) => {
            setLangId(id);
            setNotice("");
          }}
          placeholder="Search languages…"
          emptyLabel="No languages found"
        />
        <label>
          Indentation
          <select
            value={
              isPrettier
                ? prettierOpts.useTabs
                  ? "tabs"
                  : prettierOpts.tabWidth
                : clangOpts.indentWidth
            }
            onChange={(e) => {
              const v = e.target.value;
              if (isPrettier)
                setPrettierOpts({
                  ...prettierOpts,
                  useTabs: v === "tabs",
                  tabWidth: v === "tabs" ? prettierOpts.tabWidth : Number(v),
                });
              else setClangOpts({ ...clangOpts, indentWidth: Number(v) });
            }}
          >
            {Array.from({ length: 16 }, (_, i) => (
              <option key={i} value={i + 1}>
                {i + 1} {i === 0 ? "space" : "spaces"}
              </option>
            ))}
            {isPrettier && <option value="tabs">Tabs</option>}
          </select>
        </label>
        <NumberOption
          label="Print width"
          min={40}
          max={200}
          value={isPrettier ? prettierOpts.printWidth : clangOpts.columnLimit}
          onChange={(v) =>
            isPrettier
              ? setPrettierOpts({ ...prettierOpts, printWidth: v })
              : setClangOpts({ ...clangOpts, columnLimit: v })
          }
        />
        {quotes && (
          <SelectOption
            label="Quotes"
            options={["Double", "Single"]}
            value={prettierOpts.singleQuote ? "Single" : "Double"}
            onChange={(v) =>
              setPrettierOpts({ ...prettierOpts, singleQuote: v === "Single" })
            }
          />
        )}
        <button
          className={styles.settings}
          onClick={() => setShowOptions(true)}
          title="Formatting settings"
          aria-label="Formatting settings"
        >
          <GearSixIcon size={19} />
        </button>
      </div>
      <Modal
        title="Formatting settings"
        isOpen={showOptions}
        onClose={() => setShowOptions(false)}
      >
        {isPrettier ? (
          <PrettierOptionsPanel
            options={prettierOpts}
            onChange={setPrettierOpts}
          />
        ) : (
          <ClangOptionsPanel options={clangOpts} onChange={setClangOpts} />
        )}
        <div className={styles.done}>
          <button
            className={styles.formatButton}
            onClick={() => setShowOptions(false)}
          >
            Done
          </button>
        </div>
      </Modal>
      <div>
        <div className={styles.heading}>
          <label className={shared.label} htmlFor="format-input">
            Input
          </label>
          <div className={styles.actions}>
            <input
              ref={picker}
              type="file"
              hidden
              onChange={drop.handleFileInputChange}
            />
            <button onClick={() => picker.current?.click()}>
              <FolderOpenIcon size={16} />
              Open file
            </button>
            <button onClick={() => readInput()}>
              <ClipboardTextIcon size={16} />
              Paste
            </button>
            <button
              disabled={!input && !filename}
              onClick={() => {
                editInput("");
                inputRef.current?.focus();
              }}
            >
              <XIcon size={15} />
              Clear
            </button>
          </div>
        </div>
        <textarea
          id="format-input"
          ref={inputRef}
          value={input}
          onChange={(e) => editInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Paste code or drop a file here"
          rows={8}
          className={styles.editor}
          spellCheck={false}
        />
        {notice && (
          <p role="status" className={shared.description}>
            {notice}
          </p>
        )}
      </div>
      <div className={styles.bar}>
        <div className={shared.inline}>
          <button
            onClick={handleFormat}
            disabled={formatting || !input.trim()}
            className={styles.formatButton}
          >
            {formatting ? (
              <>
                <CircleNotchIcon
                  aria-hidden="true"
                  className={styles.spinner}
                />
                Formatting…
              </>
            ) : (
              <>
                <CodeIcon size={17} />
                Format Code
              </>
            )}
          </button>
          <span className={styles.shortcut}>Ctrl + Enter</span>
        </div>
        <span className={styles.power}>
          Powered by {isPrettier ? "Prettier" : "Clang-format WebAssembly"}
        </span>
      </div>
      {error && (
        <div role="alert" className={styles.error}>
          <pre className={styles.message}>{error}</pre>
        </div>
      )}
      {output && (
        <section aria-label="Formatted output" className={styles.result}>
          <div className={styles.bar}>
            <div
              className={shared.segments}
              role="group"
              aria-label="Output mode"
            >
              {(["Code", "Image"] as const).map((name) => (
                <button
                  key={name}
                  aria-pressed={mode === name}
                  onClick={() => setMode(name)}
                  className={styles.tab}
                >
                  {name}
                </button>
              ))}
            </div>
            <div className={styles.actions}>
              {mode === "Code" ? (
                <>
                  <button onClick={handleDownload}>
                    <DownloadSimpleIcon size={16} />
                    Download
                  </button>
                  <button onClick={handleCopy}>
                    {copied ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </>
              ) : (
                <button
                  onClick={handleDownloadImage}
                  disabled={exportingImage || !highlightedHtml}
                >
                  <DownloadSimpleIcon size={16} />
                  {exportingImage ? "Exporting…" : "Download PNG"}
                </button>
              )}
            </div>
          </div>
          {mode === "Code" ? (
            <div className={styles.output}>
              {highlightedHtml ? (
                <div dangerouslySetInnerHTML={{ __html: highlightedHtml }} />
              ) : (
                <pre>{output}</pre>
              )}
            </div>
          ) : (
            <>
              <div className={styles.imageSettings}>
                <Autocomplete
                  id="formatter-theme"
                  label="Theme"
                  value={themeId}
                  options={themeOptions}
                  onChange={setThemeId}
                  placeholder="Search themes…"
                  emptyLabel="No themes found"
                />
                <label>
                  Background
                  <select
                    value={imageBackground}
                    onChange={(e) => setImageBackground(e.target.value)}
                  >
                    {IMAGE_BACKGROUNDS.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                </label>
                <NumberOption
                  label="Padding"
                  value={imagePadding}
                  onChange={setImagePadding}
                  min={16}
                  max={96}
                />
                <ToggleOption
                  label="Line numbers"
                  value={showLineNumbers}
                  onChange={setShowLineNumbers}
                />
              </div>
              <div className={styles.preview}>
                <div className={styles.scale}>
                  <div
                    ref={imageRef}
                    style={{
                      background: bgDef.css,
                      padding: `${imagePadding}px`,
                      minWidth: "max-content",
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
                          {filename || lang.filename || `code.${lang.id}`}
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
            </>
          )}
        </section>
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
