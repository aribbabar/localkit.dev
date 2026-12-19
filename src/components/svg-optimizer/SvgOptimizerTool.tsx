import { PlusIcon } from "@phosphor-icons/react/dist/ssr/Plus";
import { CopyIcon } from "@phosphor-icons/react/dist/ssr/Copy";
import { PreviewBackground, type BgMode } from "../ui/PreviewBackground";
import bg from "../ui/PreviewBackground.module.css";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import { UploadSimpleIcon } from "@phosphor-icons/react/dist/ssr/UploadSimple";
import { XIcon } from "@phosphor-icons/react/dist/ssr/X";
import shared from "../ui/Shared.module.css";
import styles from "./SvgOptimizerTool.module.css";
import CancelProcessing from "../CancelProcessing";
import { useFileDrop } from "../../hooks/useFileDrop";
import { formatSize, downloadZip, downloadBlob } from "../../lib/files";
import { useToolError } from "../../hooks/useToolError";
import { cancel, optimizeSvgBatch } from "../../workers/svg";
import { useState, useEffect, useRef } from "react";
import {
  isAcceptedSvgFile,
  type OptimizedSvgResult,
} from "../../lib/svg-optimizer";

function formatPercent(value: number) {
  if (value > 0 && value < 0.1) return "<0.1";
  return value < 1 ? value.toFixed(1) : Math.round(value).toString();
}

type Entry = { file: File; result?: Omit<OptimizedSvgResult, "buffer"> };
type View = "Preview" | "Code";
type Version = "Original" | "Optimized";

function Comparison({ entry }: { entry: Entry }) {
  const [view, setView] = useState<View>("Preview");
  const [version, setVersion] = useState<Version>("Optimized");
  const [background, setBackground] = useState<BgMode>("checker");
  const { file, result } = entry;
  const optimized = result && !result.error ? result : null;
  const current = optimized && version === "Optimized" ? optimized.blob : file;
  const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null);
  const [broken, setBroken] = useState("");
  const [original, setOriginal] = useState<{ file: File; text: string } | null>(
    null,
  );
  const [feedback, setFeedback] = useState("");
  const text =
    current === file
      ? (optimized?.originalSvgString ??
        (original?.file === file ? original.text : ""))
      : optimized?.svgString;
  useEffect(() => {
    const url = URL.createObjectURL(
      current.type === "image/svg+xml"
        ? current
        : current.slice(0, current.size, "image/svg+xml"),
    );
    setImage({ blob: current, url });
    return () => URL.revokeObjectURL(url);
  }, [current]);
  useEffect(() => {
    if (view !== "Code" || optimized) return;
    let active = true;
    file
      .text()
      .then((text) => {
        if (active) setOriginal({ file, text });
      })
      .catch(() => {
        if (active) setFeedback("Could not read this file.");
      });
    return () => {
      active = false;
    };
  }, [file, optimized, view]);
  useEffect(() => setFeedback(""), [current, view]);
  useEffect(() => {
    if (!feedback) return;
    const timeout = setTimeout(() => setFeedback(""), 2000);
    return () => clearTimeout(timeout);
  }, [feedback]);
  const url = image?.blob === current ? image.url : "";
  return (
    <section aria-label="SVG comparison" className={styles.compare}>
      <div className={styles.toolbar}>
        <div className={styles.switches}>
          <div className={shared.segments} role="group" aria-label="Display">
            {(["Preview", "Code"] as const).map((mode) => (
              <button
                key={mode}
                aria-pressed={view === mode}
                onClick={() => setView(mode)}
              >
                {mode}
              </button>
            ))}
          </div>
          <div className={shared.segments} role="group" aria-label="Version">
            {(["Original", "Optimized"] as const).map((mode) => (
              <button
                key={mode}
                disabled={mode === "Optimized" && !optimized}
                aria-pressed={(optimized ? version : "Original") === mode}
                onClick={() => setVersion(mode)}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
        {view === "Preview" ? (
          <PreviewBackground value={background} onChange={setBackground} />
        ) : (
          <button
            className={styles.copy}
            disabled={!text}
            onClick={async () => {
              try {
                if (!text) return;
                await navigator.clipboard.writeText(text);
                setFeedback("Copied");
              } catch {
                setFeedback("Select and copy the code manually.");
              }
            }}
          >
            <CopyIcon size={16} />
            {feedback || "Copy"}
          </button>
        )}
      </div>
      {view === "Preview" ? (
        <div className={styles.stage + " " + bg.surface} data-bg={background}>
          {url &&
            (broken === url ? (
              <span className={styles.notice}>Preview unavailable</span>
            ) : (
              <img alt={file.name} src={url} onError={() => setBroken(url)} />
            ))}
        </div>
      ) : (
        <pre className={styles.code} tabIndex={0}>
          {text}
        </pre>
      )}
      {result?.error && (
        <p role="alert" className={styles.error}>
          {result.error}
        </p>
      )}
    </section>
  );
}

export default function SvgOptimizerTool() {
  const input = useRef<HTMLInputElement>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [selected, setSelected] = useState(0);
  const [progress, setProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [zipping, setZipping] = useState(false);
  const { reportError, errorNotice } = useToolError();
  const busy = !!progress || zipping;
  const successful = entries.flatMap(({ result }) =>
    result && !result.error ? [result] : [],
  );
  const saved = successful.reduce(
    (total, result) => total + result.bytesSaved,
    0,
  );
  const original = successful.reduce(
    (total, result) => total + result.originalBytes,
    0,
  );
  const failures = entries.filter((e) => e.result?.error).length;
  async function addFiles(files: File[]) {
    const batch = files.filter(isAcceptedSvgFile);
    if (!batch.length) {
      reportError("Choose SVG files.");
      return;
    }
    reportError(batch.length !== files.length ? "Skipped non-SVG files." : "");
    const start = entries.length;
    setEntries([...entries, ...batch.map((file) => ({ file }))]);
    setSelected(start);
    setProgress({ done: 0, total: batch.length });
    try {
      const results = await optimizeSvgBatch(batch, (index, fraction, total) =>
        setProgress({ done: index + fraction, total }),
      );
      setEntries([
        ...entries,
        ...results.map(({ buffer: _buffer, ...result }, i) => ({
          file: batch[i],
          result,
        })),
      ]);
    } catch (error) {
      setEntries(entries);
      setSelected(selected);
      if (!(error instanceof DOMException && error.name === "AbortError"))
        reportError("Optimization failed. Add the files again to retry.");
    } finally {
      setProgress(null);
    }
  }
  const {
    isDragging,
    handleFileInputChange,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  } = useFileDrop(addFiles, busy);
  function remove(i: number) {
    setEntries(entries.filter((_, index) => index !== i));
    setSelected(
      i < selected
        ? selected - 1
        : Math.max(0, Math.min(selected, entries.length - 2)),
    );
  }
  async function zip() {
    setZipping(true);
    try {
      await downloadZip(successful, "localkit-optimized-svg.zip");
    } catch {
      reportError("Could not create the ZIP. Download the files individually.");
    } finally {
      setZipping(false);
    }
  }
  const open = () => input.current?.click();
  return (
    <div
      className={styles.workspace}
      data-drag={isDragging}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <input
        hidden
        ref={input}
        aria-label="SVG files"
        type="file"
        multiple
        accept=".svg,image/svg+xml"
        disabled={busy}
        onChange={handleFileInputChange}
      />
      {errorNotice}
      {!entries.length ? (
        <button className={styles.drop} onClick={open}>
          <UploadSimpleIcon size={36} />
          <strong>Drop SVG files here</strong>
          <span className={styles.primary}>Browse files</span>
        </button>
      ) : (
        <>
          <Comparison entry={entries[selected]} />
          <div className={styles.toolbar}>
            <div className={styles.summary} role="status">
              {progress ? (
                <span>
                  Optimizing {progress.done} / {progress.total}
                </span>
              ) : (
                <>
                  <strong>
                    {entries.length} {entries.length === 1 ? "file" : "files"}
                  </strong>
                  {saved > 0 && (
                    <span className={styles.saved}>
                      {formatSize(saved)} saved (
                      {formatPercent((saved / original) * 100)}%)
                    </span>
                  )}
                  {failures > 0 && (
                    <span className={styles.error}>{failures} failed</span>
                  )}
                </>
              )}
            </div>
            <div className={styles.actions}>
              {progress ? (
                <CancelProcessing cancel={cancel} />
              ) : (
                <>
                  <button disabled={busy} onClick={open}>
                    <PlusIcon size={16} />
                    Add files
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => {
                      setEntries([]);
                      setSelected(0);
                      reportError("");
                    }}
                  >
                    Clear
                  </button>
                  {successful.length > 1 && (
                    <button
                      className={styles.primary}
                      disabled={busy}
                      onClick={zip}
                    >
                      <DownloadSimpleIcon size={16} />
                      {zipping ? "Zipping…" : "Download ZIP"}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
          <div className={styles.list} role="group" aria-label="SVG files">
            <div className={styles.head} aria-hidden="true">
              <span>File</span>
              <span>Original</span>
              <span>Optimized</span>
              <span>Savings</span>
            </div>
            {entries.map(({ file, result }, i) => {
              const ok = result && !result.error;
              return (
                <div
                  className={styles.row}
                  key={i}
                  data-selected={selected === i}
                >
                  <button
                    className={styles.select}
                    aria-pressed={selected === i}
                    onClick={() => setSelected(i)}
                  >
                    <span className={styles.name} title={file.name}>
                      {file.name}
                    </span>
                    <span>{formatSize(file.size)}</span>
                    <span className={styles.output}>
                      {ok ? formatSize(result.optimizedBytes) : "—"}
                    </span>
                    <span
                      className={
                        result?.error
                          ? styles.error
                          : ok && result.bytesSaved
                            ? styles.saved
                            : undefined
                      }
                    >
                      {!result
                        ? "Pending"
                        : result.error
                          ? "Failed"
                          : result.bytesSaved
                            ? formatPercent(result.savedPercent) + "%"
                            : "Unchanged"}
                    </span>
                  </button>
                  <div className={styles.actions}>
                    <button
                      disabled={!ok}
                      aria-label={"Download " + file.name}
                      title="Download"
                      onClick={() => {
                        if (ok) downloadBlob(result.blob, file.name);
                      }}
                    >
                      <DownloadSimpleIcon size={16} />
                      <span>Download</span>
                    </button>
                    <button
                      aria-label={"Remove " + file.name}
                      title="Remove"
                      disabled={busy}
                      onClick={() => remove(i)}
                    >
                      <XIcon size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
      <p className={styles.power}>Powered by svgtidy WebAssembly</p>
    </div>
  );
}
