import TextWorkspace from "../ui/TextWorkspace";
import { useToolError } from "../../hooks/useToolError";
import styles from "./MarkdownPreviewApp.module.css";
import { useState, useMemo } from "react";
import {
  SAMPLE_MARKDOWN,
  wordCount,
  charCount,
  lineCount,
  wrapHtmlDocument,
} from "../../lib/markdown";

function countLabel(count: number, unit: string) {
  return count + " " + unit + (count === 1 ? "" : "s");
}

export default function MarkdownPreviewApp() {
  const [renderer, setRenderer] =
    useState<typeof import("../../lib/render-markdown")>();
  const [allowImages, setAllowImages] = useState(false);
  const [source, setSource] = useState("");

  const { errorNotice, reportError } = useToolError();
  function loadRenderer() {
    if (renderer) return;
    import("../../lib/render-markdown")
      .then(setRenderer)
      .catch(() =>
        reportError("Preview unavailable. Focus the editor to retry."),
      );
  }
  const result = useMemo(
    () => renderer?.renderMarkdown(source, allowImages),
    [renderer, source, allowImages],
  );
  const html = result?.html ?? "";

  return (
    <TextWorkspace
      inputFormat="Markdown"
      source={source}
      onChange={(text) => {
        setAllowImages(false);
        reportError("");
        setSource(text);
        if (text) loadRenderer();
      }}
      onFocus={loadRenderer}
      example={SAMPLE_MARKDOWN}
      accept=".md,.markdown,.txt"
      output={html}
      downloadHtml={wrapHtmlDocument}
      controls={
        <>
          {errorNotice}
          {result?.hasRemoteImages && (
            <label className={styles.consent}>
              <input
                type="checkbox"
                checked={allowImages}
                onChange={(e) => setAllowImages(e.target.checked)}
              />
              Load HTTPS images until the next edit. HTML exports keep
              placeholders.
            </label>
          )}
        </>
      }
      status={
        <>
          <span>
            {countLabel(wordCount(source), "word")} ·{" "}
            {countLabel(charCount(source), "character")} ·{" "}
            {countLabel(lineCount(source), "line")}
          </span>
          <span>Powered by Marked</span>
        </>
      }
    >
      <div
        className={styles.preview}
        dangerouslySetInnerHTML={{ __html: result?.preview ?? html }}
      />
    </TextWorkspace>
  );
}
