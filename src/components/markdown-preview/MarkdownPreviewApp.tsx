import { CheckIcon } from "@phosphor-icons/react/dist/ssr/Check";
import { CopyIcon } from "@phosphor-icons/react/dist/ssr/Copy";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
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
            {copied === "md" ? (
              <CheckIcon aria-hidden="true" className={shared.actionIcon} />
            ) : (
              <CopyIcon aria-hidden="true" className={shared.actionIcon} />
            )}
            {copied === "md" ? "Copied" : "Copy MD"}
          </button>
          <button
            disabled={pending}
            onClick={handleCopyHtml}
            className={styles.copy}
          >
            {copied === "html" ? (
              <CheckIcon aria-hidden="true" className={shared.actionIcon} />
            ) : (
              <CopyIcon aria-hidden="true" className={shared.actionIcon} />
            )}
            {copied === "html" ? "Copied" : "Copy HTML"}
          </button>
          <button onClick={handleDownloadMarkdown} className={styles.copy}>
            <DownloadSimpleIcon
              aria-hidden="true"
              className={shared.actionIcon}
            />
            .md
          </button>
          <button
            disabled={pending}
            onClick={handleDownloadHtml}
            className={styles.download}
          >
            <DownloadSimpleIcon
              aria-hidden="true"
              className={shared.actionIcon}
            />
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
