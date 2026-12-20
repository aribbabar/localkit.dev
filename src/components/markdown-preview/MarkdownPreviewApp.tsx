import TextWorkspace from "../ui/TextWorkspace";
import { useToolError } from "../../hooks/useToolError";
import styles from "./MarkdownPreviewApp.module.css";
import { useState, useEffect, useRef, memo } from "react";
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
  const worker = useRef<Worker | null>(null);
  const [result, setResult] =
    useState<
      ReturnType<typeof import("../../lib/render-markdown").renderMarkdown>
    >();
  const [pending, setPending] = useState(false);
  const [retry, setRetry] = useState(0);
  const [allowImages, setAllowImages] = useState(false);
  const [source, setSource] = useState("");

  const { errorNotice, reportError } = useToolError();
  useEffect(() => () => worker.current?.terminate(), []);
  useEffect(() => {
    if (!source) return;
    let active = true;
    let running = false;
    const fail = () => {
      if (!active) return;
      worker.current?.terminate();
      worker.current = null;
      setResult(undefined);
      setPending(false);
      reportError("Preview unavailable. Focus the editor to retry.");
    };
    const timer = setTimeout(() => {
      try {
        const renderer = (worker.current ??= new Worker(
          new URL("./render.worker.ts", import.meta.url),
          { type: "module" },
        ));
        renderer.onmessage = ({ data }) => {
          if (!active) return;
          running = false;
          setResult(data);
          setPending(false);
          reportError("");
        };
        renderer.onerror = fail;
        running = true;
        renderer.postMessage({ source, allowImages });
      } catch {
        fail();
      }
    }, 120);
    return () => {
      clearTimeout(timer);
      active = false;
      if (running) {
        worker.current?.terminate();
        worker.current = null;
      }
    };
  }, [source, allowImages, retry, reportError]);
  const html = result?.html ?? "";

  return (
    <TextWorkspace
      inputFormat="Markdown"
      source={source}
      onChange={(text) => {
        if (text === source) return;
        setPending(!!text);
        if (!text || allowImages) setResult(undefined);
        setAllowImages(false);
        reportError("");
        setSource(text);
      }}
      onFocus={() => {
        if (source && !result && !pending) {
          setPending(true);
          setRetry((n) => n + 1);
        }
      }}
      example={SAMPLE_MARKDOWN}
      accept=".md,.markdown,.txt"
      output={pending ? "" : html}
      downloadHtml={wrapHtmlDocument}
      controls={
        <>
          {errorNotice}
          {result?.hasRemoteImages && (
            <label className={styles.consent}>
              <input
                type="checkbox"
                checked={allowImages}
                onChange={(e) => {
                  setPending(true);
                  setAllowImages(e.target.checked);
                }}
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
      <Preview html={(allowImages && result?.preview) || html} />
    </TextWorkspace>
  );
}

const Preview = memo(function Preview({ html }: { html: string }) {
  return (
    <div
      className={styles.preview}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
});
