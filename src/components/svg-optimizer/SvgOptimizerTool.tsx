import shared from "../ui/Shared.module.css";
import styles from "./SvgOptimizerTool.module.css";
import CancelProcessing from "../CancelProcessing";
import { useFileDrop } from "../../hooks/useFileDrop";
import { formatSize, downloadZip, downloadBlob } from "../../lib/files";
import { useToolError } from "../../hooks/useToolError";
import { cancel, optimizeSvgBatch } from "../../workers/svg";
import { useState } from "react";
import {
  isAcceptedSvgFile,
  type OptimizedSvgResult,
} from "../../lib/svg-optimizer";

type ViewMode = "optimized" | "original";

function formatPercent(value: number) {
  return value < 1 ? value.toFixed(1) : Math.round(value).toString();
}

export default function SvgOptimizerTool() {
  const { reportError, errorNotice } = useToolError();

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [optimizedResults, setOptimizedResults] = useState<
    OptimizedSvgResult[]
  >([]);

  const [isOptimizing, setIsOptimizing] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>("optimized");
  const [progress, setProgress] = useState({
    fileIndex: 0,
    fileProgress: 0,
    total: 0,
  });

  const hasFiles = selectedFiles.length > 0;
  const hasResults = optimizedResults.length > 0;
  const previewFile = selectedFiles[previewIndex] ?? null;
  const previewResult = optimizedResults[previewIndex] ?? null;
  const successCount = optimizedResults.filter(
    (result) => !result.error,
  ).length;
  const failCount = optimizedResults.length - successCount;
  const totalBytesSaved = optimizedResults.reduce(
    (sum, result) => sum + result.bytesSaved,
    0,
  );
  const totalOriginalBytes = optimizedResults.reduce(
    (sum, result) => sum + result.originalBytes,
    0,
  );
  const totalSavedPercent =
    totalOriginalBytes > 0 ? (totalBytesSaved / totalOriginalBytes) * 100 : 0;
  const progressPercent = progress.total
    ? Math.round(
        ((progress.fileIndex + progress.fileProgress) / progress.total) * 100,
      )
    : 0;

  function addFiles(files: File[]) {
    const nextFiles = files.filter(isAcceptedSvgFile);
    if (!nextFiles.length) return;
    setSelectedFiles((prev) => [...prev, ...nextFiles]);
    setOptimizedResults([]);
    setPreviewIndex(0);
  }

  const {
    isDragging,
    handleFileInputChange,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  } = useFileDrop(addFiles, isOptimizing);

  function removeFile(index: number) {
    setSelectedFiles((prev) =>
      prev.filter((_, currentIndex) => currentIndex !== index),
    );
    setOptimizedResults([]);
    setPreviewIndex(0);
  }

  function clearFiles() {
    setSelectedFiles([]);
    setOptimizedResults([]);
    setPreviewIndex(0);
    setProgress({ fileIndex: 0, fileProgress: 0, total: 0 });
  }

  async function optimizeFiles() {
    if (!selectedFiles.length || isOptimizing) return;

    reportError("");
    setIsOptimizing(true);
    setOptimizedResults([]);
    setProgress({ fileIndex: 0, fileProgress: 0, total: selectedFiles.length });

    try {
      const results = await optimizeSvgBatch(
        selectedFiles,
        (fileIndex, fileProgress, totalFiles) =>
          setProgress({ fileIndex, fileProgress, total: totalFiles }),
      );
      setOptimizedResults(results);
      const firstSuccess = results.findIndex((result) => !result.error);
      setPreviewIndex(firstSuccess >= 0 ? firstSuccess : 0);
      if (firstSuccess >= 0) {
        setViewMode("optimized");
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      reportError(
        `Optimization error: ${err instanceof Error ? err.message : String(err)}`,
      );
    } finally {
      setIsOptimizing(false);
    }
  }

  function downloadFile(result: OptimizedSvgResult) {
    if (result.error) return;

    downloadBlob(result.blob, result.name);
  }

  async function downloadAll() {
    const successfulResults = optimizedResults.filter(
      (result) => !result.error,
    );
    if (!successfulResults.length || isZipping) return;

    if (successfulResults.length === 1) {
      downloadFile(successfulResults[0]);
      return;
    }

    setIsZipping(true);
    try {
      await downloadZip(successfulResults, "localkit-optimized-svg.zip");
    } catch (err: unknown) {
      reportError(
        `ZIP error: ${err instanceof Error ? err.message : String(err)}`,
      );
    } finally {
      setIsZipping(false);
    }
  }

  return (
    <div className={shared.toolGrid}>
      {errorNotice}
      {isOptimizing && <CancelProcessing cancel={cancel} />}

      <div className={shared.sections}>
        <div
          className={`${shared.dropZone} ${
            isDragging ? styles.dragging : shared.dragIdle
          }`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <input
            type="file"
            multiple
            accept=".svg,image/svg+xml"
            className={shared.fileInput}
            onChange={handleFileInputChange}
          />

          <div className={styles.uploadBadge}>
            <svg
              className={styles.uploadIcon}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
              />
            </svg>
          </div>

          <p className={shared.heading}>
            Drop SVG files here or <span className={styles.accent}>browse</span>
          </p>
          <p className={shared.fileHint}>
            Optimize one file or batch-process a whole set locally
          </p>
        </div>

        {hasFiles && previewFile && (
          <div className={shared.card}>
            <div className={styles.toolbar}>
              <div className={shared.inline}>
                {(["optimized", "original"] as ViewMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setViewMode(mode)}
                    className={`${styles.tab} ${
                      viewMode === mode ? styles.active : shared.quiet
                    }`}
                  >
                    {mode === "optimized" ? "Optimized" : "Original"}
                  </button>
                ))}
              </div>
              <div className={styles.details}>
                <p className={styles.fileName}>{previewFile.name}</p>
                <p className={shared.microcopy}>
                  {previewResult?.error
                    ? "Optimization failed"
                    : previewResult
                      ? `${formatSize(previewResult.originalBytes)} to ${formatSize(previewResult.optimizedBytes)}`
                      : "Run the optimizer to inspect cleaned markup"}
                </p>
              </div>
            </div>

            <div className={styles.canvas}>
              {previewResult?.error ? (
                <div className={styles.error}>
                  <svg
                    className={styles.errorIcon}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"
                    />
                  </svg>
                  <p className={styles.errorTitle}>Optimization failed</p>
                  <p className={shared.microcopy}>{previewResult.error}</p>
                </div>
              ) : viewMode === "original" ? (
                <div className={shared.stackSmall}>
                  <p className={styles.message}>Original</p>
                  <CodePanel code={previewResult?.originalSvgString ?? ""} />
                </div>
              ) : (
                <div className={shared.stackSmall}>
                  <p className={styles.hint}>Optimized</p>
                  <CodePanel code={previewResult?.svgString ?? ""} />
                </div>
              )}
            </div>
          </div>
        )}

        {isOptimizing && (
          <div className={shared.panel}>
            <div className={shared.progressHeader}>
              <span className={shared.label}>Optimizing...</span>
              <span className={shared.fileSize}>
                {Math.min(progress.fileIndex + 1, progress.total)}/
                {progress.total}
              </span>
            </div>
            <div className={shared.progressTrack}>
              <div
                className={styles.progress}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {hasResults && (
          <div className={shared.panel}>
            <div className={styles.header}>
              <div>
                <h3 className={styles.title}>Optimization complete</h3>
                <p className={styles.summary}>
                  Saved {formatSize(totalBytesSaved)} across {successCount} file
                  {successCount === 1 ? "" : "s"}
                  {successCount > 0
                    ? ` (${formatPercent(totalSavedPercent)}%)`
                    : ""}
                </p>
                {failCount > 0 && (
                  <p className={styles.status}>
                    {failCount} file{failCount === 1 ? "" : "s"} failed
                  </p>
                )}
              </div>
              {successCount > 0 && (
                <button
                  type="button"
                  onClick={downloadAll}
                  disabled={isZipping}
                  className={styles.action}
                >
                  <svg
                    className={shared.actionIcon}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"
                    />
                  </svg>
                  {isZipping
                    ? "Zipping..."
                    : successCount > 1
                      ? "Download ZIP"
                      : "Download"}
                </button>
              )}
            </div>

            <div className={shared.stackSmall}>
              {optimizedResults.map((result, index) => (
                <div
                  key={`${result.name}-${index}`}
                  className={`${styles.file} ${
                    result.error
                      ? previewIndex === index
                        ? styles.failedSelected
                        : styles.failed
                      : previewIndex === index
                        ? styles.selected
                        : styles.unselected
                  }`}
                  onClick={() => setPreviewIndex(index)}
                >
                  <div
                    className={`${styles.badge} ${
                      result.error ? styles.errorBadge : styles.successBadge
                    }`}
                  >
                    {result.error ? (
                      <svg
                        className={shared.errorIcon}
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M6 18L18 6M6 6l12 12"
                        />
                      </svg>
                    ) : (
                      <svg
                        className={styles.fileIcon}
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M4.5 12.75l6 6 9-13.5"
                        />
                      </svg>
                    )}
                  </div>
                  <div className={shared.fileDetails}>
                    <p className={shared.fileName}>{result.name}</p>
                    {result.error ? (
                      <p className={styles.fileStatus} title={result.error}>
                        Failed
                      </p>
                    ) : (
                      <p className={shared.microcopy}>
                        {formatSize(result.originalBytes)}
                        <span className={shared.separator}>&rarr;</span>
                        {formatSize(result.optimizedBytes)}
                        <span className={shared.separator}>•</span>
                        saved {formatPercent(result.savedPercent)}%
                      </p>
                    )}
                  </div>
                  {!result.error && (
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        downloadFile(result);
                      }}
                      className={styles.retry}
                    >
                      Save
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className={shared.stack}>
        <div className={shared.panel}>
          <h2 className={shared.heading}>
            Clean SVG markup without changing the artwork
          </h2>
          <p className={styles.description}>
            This tool runs <code>svgtidy</code> locally in your browser to strip
            comments, metadata, hidden elements, and other redundant markup.
          </p>
          <ul className={styles.notes}>
            <li>Batch optimize multiple SVG files in one pass.</li>
            <li>Inspect the cleaned SVG code before downloading.</li>
            <li>Download one file or package the whole batch as a ZIP.</li>
          </ul>
        </div>

        <div className={shared.panel}>
          <div className={shared.fieldGroup}>
            <p className={shared.label}>Selected files</p>
            <p className={styles.summary}>
              {selectedFiles.length
                ? `${selectedFiles.length} file${selectedFiles.length === 1 ? "" : "s"} ready`
                : "Add SVG files to begin"}
            </p>
          </div>

          <div className={shared.stackSmall}>
            <button
              type="button"
              onClick={optimizeFiles}
              disabled={!selectedFiles.length || isOptimizing}
              className={styles.optimize}
            >
              <svg
                className={shared.icon}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M16.5 3.75V18m0 0l3.75-3.75M16.5 18l-3.75-3.75M7.5 20.25V6m0 0L3.75 9.75M7.5 6l3.75 3.75"
                />
              </svg>
              {isOptimizing ? "Optimizing..." : "Optimize with svgtidy"}
            </button>

            <button
              type="button"
              onClick={clearFiles}
              disabled={!selectedFiles.length}
              className={styles.reset}
            >
              Clear files
            </button>
          </div>

          {previewResult && !previewResult.error && (
            <div className={styles.metrics}>
              <p className={styles.hint}>Selected Result</p>
              <div className={styles.stats}>
                <div className={shared.toolbar}>
                  <span>Original size</span>
                  <span className={styles.original}>
                    {formatSize(previewResult.originalBytes)}
                  </span>
                </div>
                <div className={shared.toolbar}>
                  <span>Optimized size</span>
                  <span className={styles.original}>
                    {formatSize(previewResult.optimizedBytes)}
                  </span>
                </div>
                <div className={shared.toolbar}>
                  <span>Saved</span>
                  <span className={styles.saved}>
                    {formatSize(previewResult.bytesSaved)} (
                    {formatPercent(previewResult.savedPercent)}%)
                  </span>
                </div>
              </div>
            </div>
          )}

          {selectedFiles.length > 0 && (
            <div className={styles.options}>
              {selectedFiles.map((file, index) => (
                <div
                  key={`${file.name}-${index}`}
                  className={`${styles.option} ${
                    previewIndex === index ? styles.selected : shared.inactive
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setPreviewIndex(index)}
                    className={styles.optionLabel}
                  >
                    <p className={shared.fileName}>{file.name}</p>
                    <p className={shared.microcopy}>{formatSize(file.size)}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeFile(index)}
                    className={styles.help}
                    aria-label={`Remove ${file.name}`}
                  >
                    <svg
                      className={shared.actionIcon}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function CodePanel({ code }: { code: string }) {
  return <pre className={styles.code}>{code}</pre>;
}
