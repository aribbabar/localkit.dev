import shared from "../ui/Shared.module.css";
import styles from "./MarkdownPreviewApp.module.css";
import { useState, useCallback, useMemo, useRef } from "react";
import {
  SAMPLE_MARKDOWN,
  wordCount,
  charCount,
  lineCount,
  wrapHtmlDocument,
} from "../../lib/markdown";

type ViewMode = "split" | "editor" | "preview";

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function MarkdownPreviewApp({
  initialHtml,
}: {
  initialHtml: string;
}) {
  const [renderer, setRenderer] =
    useState<typeof import("../../lib/render-markdown")>();
  const [loadError, setLoadError] = useState(false);
  const [allowImages, setAllowImages] = useState(false);
  function loadRenderer() {
    if (renderer) return;
    import("../../lib/render-markdown")
      .then(setRenderer)
      .catch(() => setLoadError(true));
  }
  const [source, setSource] = useState(SAMPLE_MARKDOWN);
  const [copied, setCopied] = useState<"md" | "html" | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const previewRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  /* ── Derived state ───────────────────────────────────────────── */

  const result = useMemo(
    () => renderer?.renderMarkdown(source, allowImages),
    [renderer, source, allowImages],
  );
  const pending = !renderer && source !== SAMPLE_MARKDOWN;
  const html = result?.html ?? (pending ? "" : initialHtml);
  const stats = useMemo(
    () => ({
      words: wordCount(source),
      chars: charCount(source),
      lines: lineCount(source),
    }),
    [source],
  );

  /* ── Sync scroll positions ───────────────────────────────────── */

  const handleEditorScroll = useCallback(() => {
    if (viewMode !== "split" || !textareaRef.current || !previewRef.current)
      return;
    const ta = textareaRef.current;
    const ratio = ta.scrollTop / (ta.scrollHeight - ta.clientHeight || 1);
    const preview = previewRef.current;
    preview.scrollTop = ratio * (preview.scrollHeight - preview.clientHeight);
  }, [viewMode]);

  /* ── Actions ─────────────────────────────────────────────────── */

  const handleCopyMarkdown = useCallback(() => {
    navigator.clipboard.writeText(source).then(() => {
      setCopied("md");
      setTimeout(() => setCopied(null), 1500);
    });
  }, [source]);

  const handleCopyHtml = useCallback(() => {
    navigator.clipboard.writeText(html).then(() => {
      setCopied("html");
      setTimeout(() => setCopied(null), 1500);
    });
  }, [html]);

  const handleDownloadHtml = useCallback(() => {
    const doc = wrapHtmlDocument(html);
    const blob = new Blob([doc], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "preview.html";
    a.click();
    URL.revokeObjectURL(url);
  }, [html]);

  const handleDownloadMarkdown = useCallback(() => {
    const blob = new Blob([source], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "document.md";
    a.click();
    URL.revokeObjectURL(url);
  }, [source]);

  /* ── Render ──────────────────────────────────────────────────── */

  return (
    <div className={shared.stack}>
      {/* ── Toolbar ─────────────────────────────────────────────── */}
      <div className={styles.toolbar}>
        {/* View mode tabs */}
        <div className={shared.segments}>
          {(["split", "editor", "preview"] as ViewMode[]).map((mode) => (
            <button
              key={mode}
              onClick={() => setViewMode(mode)}
              className={`${styles.tab} ${
                viewMode === mode ? styles.selected : shared.quiet
              }`}
            >
              {mode === "split"
                ? "Split"
                : mode === "editor"
                  ? "Editor"
                  : "Preview"}
            </button>
          ))}
        </div>

        {/* Action buttons */}
        <div className={styles.actions}>
          <button onClick={handleCopyMarkdown} className={styles.copy}>
            {copied === "md" ? <CheckIcon /> : <ClipboardIcon />}
            {copied === "md" ? "Copied" : "Copy MD"}
          </button>
          <button
            disabled={pending}
            onClick={handleCopyHtml}
            className={styles.copy}
          >
            {copied === "html" ? <CheckIcon /> : <ClipboardIcon />}
            {copied === "html" ? "Copied" : "Copy HTML"}
          </button>
          <button onClick={handleDownloadMarkdown} className={styles.copy}>
            <DownloadIcon />
            .md
          </button>
          <button
            disabled={pending}
            onClick={handleDownloadHtml}
            className={styles.download}
          >
            <DownloadIcon />
            .html
          </button>
        </div>
      </div>

      {pending && (
        <p role="status">
          {loadError
            ? "Preview unavailable. Refocus the editor to retry."
            : "Loading preview…"}
        </p>
      )}
      {result?.hasRemoteImages && (
        <label className={styles.consent}>
          <input
            type="checkbox"
            checked={allowImages}
            onChange={(e) => setAllowImages(e.target.checked)}
          />
          Load HTTPS images from external sites until the next edit. HTML
          exports keep placeholders.
        </label>
      )}
      {/* ── Editor + Preview panes ──────────────────────────────── */}
      <div
        className={`${styles.layout} ${
          viewMode === "split" ? styles.split : styles.single
        }`}
        style={{ minHeight: "32rem" }}
      >
        {/* Editor */}
        {viewMode !== "preview" && (
          <div className={styles.pane}>
            <div className={shared.fieldHeader}>
              <label className={shared.label}>Markdown</label>
              <span className={shared.microcopy}>
                {stats.words} words &middot; {stats.lines} lines
              </span>
            </div>
            <textarea
              ref={textareaRef}
              value={source}
              aria-label="Markdown"
              onFocus={loadRenderer}
              onChange={(e) => {
                loadRenderer();
                setAllowImages(false);
                setSource(e.target.value);
              }}
              onScroll={handleEditorScroll}
              placeholder="Type or paste your Markdown here..."
              className={styles.editor}
              spellCheck={false}
            />
          </div>
        )}

        {/* Preview */}
        {viewMode !== "editor" && (
          <div className={styles.pane}>
            <div className={shared.fieldHeader}>
              <label className={shared.label}>Preview</label>
              <span className={shared.microcopy}>{stats.chars} characters</span>
            </div>
            <div
              ref={previewRef}
              data-markdown-preview
              className={styles.preview}
              dangerouslySetInnerHTML={{ __html: result?.preview ?? html }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Icons                                                              */
/* ------------------------------------------------------------------ */

function ClipboardIcon() {
  return (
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
  );
}

function CheckIcon() {
  return (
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
  );
}

function DownloadIcon() {
  return (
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
  );
}
