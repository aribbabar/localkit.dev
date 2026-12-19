import shared from "../ui/Shared.module.css";
import styles from "./ImageToSvgTool.module.css";
import CancelProcessing from "../CancelProcessing";
import { useFileDrop } from "../../hooks/useFileDrop";
import { useObjectUrl } from "../../hooks/useObjectUrl";
import { formatSize, downloadZip, downloadBlob } from "../../lib/files";
import { useToolError } from "../../hooks/useToolError";
import { cancel, convertBatch, convertFile } from "../../workers/trace";
import { useRestorePreferences } from "../../hooks/useRestorePreferences";
import {
  startTransition,
  useDeferredValue,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  extractImageData,
  POTRACE_PREVIEW_MAX_DIM,
  type PotraceOptions,
  type SvgResult,
} from "../../lib/image-to-svg";
import { optimizeSvgAsset } from "../../workers/svg";
import {
  DEFAULT_IMAGE_TO_SVG_PREFERENCES,
  loadImageToSvgPreferences,
  saveImageToSvgPreferences,
} from "./preferences";
import TraceSettings from "./TraceSettings";

const ACCEPTED_INPUTS =
  "image/png,image/jpeg,image/gif,image/bmp,image/webp,image/tiff";

function isAcceptedImage(file: File) {
  return file.type.startsWith("image/");
}

function toSvgName(filename: string): string {
  const dotIndex = filename.lastIndexOf(".");
  const baseName = dotIndex > 0 ? filename.slice(0, dotIndex) : filename;
  return `${baseName}.svg`;
}

type BgMode = "dark" | "light" | "checker";
type ViewMode = "svg" | "original" | "side-by-side";

const LIVE_PREVIEW_DEBOUNCE_MS = 300;

const BG_STYLES: Record<BgMode, React.CSSProperties> = {
  dark: { backgroundColor: "#0c0c1d" },
  light: { backgroundColor: "#ffffff" },
  checker: {
    backgroundImage:
      "linear-gradient(45deg, #1a1b3e 25%, transparent 25%), linear-gradient(-45deg, #1a1b3e 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1a1b3e 75%), linear-gradient(-45deg, transparent 75%, #1a1b3e 75%)",
    backgroundSize: "20px 20px",
    backgroundPosition: "0 0, 0 10px, 10px -10px, -10px 0px",
    backgroundColor: "#0f1029",
  },
};

export default function ImageToSvgTool() {
  const { reportError, errorNotice } = useToolError();

  const savedPreferences = DEFAULT_IMAGE_TO_SVG_PREFERENCES;

  // File state
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [convertedResults, setConvertedResults] = useState<SvgResult[]>([]);

  // Settings
  const [potraceOpts, setPotraceOpts] = useState<PotraceOptions>(
    savedPreferences.potrace,
  );

  // UI states

  const [isConverting, setIsConverting] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [progress, setProgress] = useState({
    fileIndex: 0,
    fileProgress: 0,
    total: 0,
  });

  // Preview
  const [previewIndex, setPreviewIndex] = useState(0);
  const [bgMode, setBgMode] = useState<BgMode>("checker");
  const [zoom, setZoom] = useState(100);
  const [viewMode, setViewMode] = useState<ViewMode>("svg");
  const [livePreviewResult, setLivePreviewResult] = useState<SvgResult | null>(
    null,
  );
  const [isPreviewRendering, setIsPreviewRendering] = useState(false);
  const previewImageDataCacheRef = useRef(
    new WeakMap<File, Promise<ImageData>>(),
  );
  const previewRequestIdRef = useRef(0);
  const deferredPotraceOpts = useDeferredValue(potraceOpts);
  const hasFiles = selectedFiles.length > 0;
  const hasResults = convertedResults.length > 0;
  const previewFile = selectedFiles[previewIndex] ?? null;
  const previewResult = livePreviewResult;
  // Save preferences
  const preferencesReady = useRestorePreferences(
    loadImageToSvgPreferences,
    (value) => {
      setPotraceOpts(value.potrace);
    },
  );
  useEffect(() => {
    if (!preferencesReady) return;
    saveImageToSvgPreferences({
      potrace: potraceOpts,
    });
  }, [preferencesReady, potraceOpts]);

  const svgBlobUrl = useObjectUrl(
    previewResult?.error ? null : previewResult?.blob,
  );
  const originalBlobUrl = useObjectUrl(previewFile);
  useEffect(() => {
    setLivePreviewResult(null);
    setIsPreviewRendering(false);
  }, [previewFile]);

  useEffect(() => {
    if (!previewFile || isConverting) {
      previewRequestIdRef.current += 1;
      setIsPreviewRendering(false);
      return;
    }

    const requestId = ++previewRequestIdRef.current;
    const timerId = window.setTimeout(async () => {
      setIsPreviewRendering(true);

      try {
        let imageDataPromise =
          previewImageDataCacheRef.current.get(previewFile);
        if (!imageDataPromise) {
          imageDataPromise = extractImageData(
            previewFile,
            POTRACE_PREVIEW_MAX_DIM,
          );
          previewImageDataCacheRef.current.set(previewFile, imageDataPromise);
        }

        const imageData = await imageDataPromise;
        const result = await convertFile(previewFile, deferredPotraceOpts, {
          imageData,
        });

        if (previewRequestIdRef.current !== requestId) return;

        startTransition(() => {
          setLivePreviewResult(result);
        });
      } catch (err) {
        previewImageDataCacheRef.current.delete(previewFile);
        if (previewRequestIdRef.current !== requestId) return;

        const message = err instanceof Error ? err.message : String(err);
        startTransition(() => {
          setLivePreviewResult({
            name: toSvgName(previewFile.name),
            svgString: "",
            blob: new Blob([], { type: "image/svg+xml" }),
            buffer: new ArrayBuffer(0),
            error: message,
          });
        });
      } finally {
        if (previewRequestIdRef.current === requestId) {
          setIsPreviewRendering(false);
        }
      }
    }, LIVE_PREVIEW_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [deferredPotraceOpts, previewFile, isConverting]);

  // ── File handling ────────────────────────────────────────────────────

  function addFiles(files: File[]) {
    const nextFiles = files.filter(isAcceptedImage);
    if (!nextFiles.length) return;
    setSelectedFiles((prev) => [...prev, ...nextFiles]);
    setConvertedResults([]);
    setPreviewIndex(0);
  }

  const {
    isDragging,
    handleFileInputChange,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  } = useFileDrop(addFiles, isConverting);

  function removeFile(index: number) {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
    setConvertedResults([]);
    setPreviewIndex(0);
  }

  function clearFiles() {
    setSelectedFiles([]);
    setConvertedResults([]);
    setPreviewIndex(0);
    setProgress({ fileIndex: 0, fileProgress: 0, total: 0 });
  }

  // ── Conversion ───────────────────────────────────────────────────────

  async function convertFiles() {
    if (!selectedFiles.length || isConverting) return;

    reportError("");
    setIsConverting(true);
    setProgress({ fileIndex: 0, fileProgress: 0, total: selectedFiles.length });
    setConvertedResults([]);

    try {
      const results = await convertBatch(
        selectedFiles,
        { potrace: potraceOpts },
        (fileIndex, fileProgress, totalFiles) =>
          setProgress({ fileIndex, fileProgress, total: totalFiles }),
      );
      setConvertedResults(results);
      // Auto-select first successful result for preview
      const firstSuccess = results.findIndex((r) => !r.error);
      setPreviewIndex(firstSuccess >= 0 ? firstSuccess : 0);
    } catch (err: any) {
      if (err?.name !== "AbortError")
        reportError(`Conversion error: ${err?.message ?? String(err)}`);
    } finally {
      setIsConverting(false);
    }
  }

  // ── Download ─────────────────────────────────────────────────────────

  async function buildDownloadAsset(file: SvgResult) {
    try {
      return await optimizeSvgAsset(file.name, file.svgString);
    } catch {
      return file;
    }
  }

  async function downloadFile(file: SvgResult) {
    const downloadAsset = await buildDownloadAsset(file);
    downloadBlob(downloadAsset.blob, downloadAsset.name);
  }

  async function downloadAll() {
    const successful = convertedResults.filter((r) => !r.error);
    if (!successful.length || isZipping) return;

    if (successful.length === 1) {
      downloadFile(successful[0]);
      return;
    }

    setIsZipping(true);
    try {
      const assets = [];
      for (const file of successful)
        assets.push(await buildDownloadAsset(file));
      await downloadZip(assets, "localkit-image-to-svg.zip");
    } catch (err: any) {
      reportError(`Zip error: ${err?.message ?? String(err)}`);
    } finally {
      setIsZipping(false);
    }
  }

  // ── Render ───────────────────────────────────────────────────────────

  const progressPercent = progress.total
    ? Math.round(
        ((progress.fileIndex + progress.fileProgress) / progress.total) * 100,
      )
    : 0;

  return (
    <div className={shared.toolGrid}>
      {errorNotice}
      {isConverting && <CancelProcessing cancel={cancel} />}

      {/* ── Left column ──────────────────────────────────────────────── */}
      <div className={shared.sections}>
        {/* Drop zone */}
        <div
          className={`${shared.dropZone} ${
            isDragging ? shared.dragActive : shared.dragIdle
          }`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <input
            type="file"
            multiple
            accept={ACCEPTED_INPUTS}
            className={shared.fileInput}
            onChange={handleFileInputChange}
          />

          <div className={shared.uploadBadge}>
            <svg
              className={shared.uploadIcon}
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
            Drop images here or <span className={shared.highlight}>browse</span>
          </p>
          <p className={shared.fileHint}>PNG, JPG, GIF, BMP, WebP, TIFF</p>
          <p className={shared.hint}>
            Multiple files supported for batch conversion
          </p>
        </div>

        {/* SVG Preview */}
        {hasFiles && previewFile && (
          <div className={styles.preview}>
            {/* Preview toolbar */}
            <div className={styles.toolbar}>
              <div className={shared.inline}>
                {/* View mode toggle */}
                {(["svg", "original", "side-by-side"] as ViewMode[]).map(
                  (mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setViewMode(mode)}
                      className={`${styles.tab} ${
                        viewMode === mode ? styles.active : shared.quiet
                      }`}
                    >
                      {mode === "side-by-side"
                        ? "Side by Side"
                        : mode === "svg"
                          ? "SVG"
                          : "Original"}
                    </button>
                  ),
                )}
              </div>
              <div className={shared.row}>
                <div className={styles.details}>
                  <p className={styles.name}>{previewFile.name}</p>
                  <p className={shared.microcopy}>
                    {isPreviewRendering
                      ? "Updating live preview..."
                      : `Live preview at ${POTRACE_PREVIEW_MAX_DIM}px max`}
                  </p>
                </div>
                {/* Background mode */}
                {(["checker", "dark", "light"] as BgMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setBgMode(mode)}
                    className={`${styles.swatch} ${
                      bgMode === mode ? styles.selected : styles.idle
                    }`}
                    style={
                      mode === "checker"
                        ? {
                            backgroundImage:
                              "linear-gradient(45deg, #666 25%, transparent 25%, transparent 75%, #666 75%)",
                            backgroundSize: "6px 6px",
                            backgroundColor: "#999",
                          }
                        : {
                            backgroundColor:
                              mode === "dark" ? "#0c0c1d" : "#ffffff",
                          }
                    }
                    title={mode}
                  />
                ))}
                {/* Zoom */}
                <select
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className={styles.select}
                >
                  {[50, 75, 100, 150, 200].map((z) => (
                    <option key={z} value={z}>
                      {z}%
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Preview area */}
            <div
              className={styles.controls}
              style={{
                ...BG_STYLES[bgMode],
                minHeight: "300px",
                maxHeight: "500px",
              }}
            >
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
                  <p className={styles.message}>Preview Failed</p>
                  <p className={styles.hint}>{previewResult.error}</p>
                </div>
              ) : viewMode === "side-by-side" ? (
                <div
                  className={styles.comparison}
                  style={{ minHeight: "300px", maxHeight: "500px" }}
                >
                  <div className={styles.original}>
                    {originalBlobUrl && (
                      <img
                        src={originalBlobUrl}
                        alt="Original"
                        className={styles.image}
                        style={{
                          transform: `scale(${zoom / 100})`,
                          transformOrigin: "center center",
                        }}
                      />
                    )}
                  </div>
                  <div className={styles.result}>
                    {svgBlobUrl ? (
                      <img
                        src={svgBlobUrl}
                        alt="SVG Preview"
                        className={styles.image}
                        style={{
                          transform: `scale(${zoom / 100})`,
                          transformOrigin: "center center",
                        }}
                      />
                    ) : (
                      <PreviewLoadingState />
                    )}
                  </div>
                </div>
              ) : viewMode === "original" ? (
                originalBlobUrl && (
                  <img
                    src={originalBlobUrl}
                    alt="Original"
                    className={styles.image}
                    style={{
                      transform: `scale(${zoom / 100})`,
                      transformOrigin: "center center",
                    }}
                  />
                )
              ) : svgBlobUrl ? (
                <img
                  src={svgBlobUrl}
                  alt="SVG Preview"
                  className={styles.vector}
                  style={{
                    transform: `scale(${zoom / 100})`,
                    transformOrigin: "center center",
                  }}
                />
              ) : (
                <PreviewLoadingState />
              )}
            </div>

            {/* File navigation for batch */}
            {selectedFiles.length > 1 && (
              <div className={styles.footer}>
                <button
                  type="button"
                  onClick={() => setPreviewIndex((i) => Math.max(0, i - 1))}
                  disabled={previewIndex === 0}
                  className={styles.action}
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
                      d="M15 19l-7-7 7-7"
                    />
                  </svg>
                </button>
                <span className={shared.description}>
                  {previewIndex + 1} / {selectedFiles.length}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPreviewIndex((i) =>
                      Math.min(selectedFiles.length - 1, i + 1),
                    )
                  }
                  disabled={previewIndex === selectedFiles.length - 1}
                  className={styles.action}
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
                      d="M9 5l7 7-7 7"
                    />
                  </svg>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Right column ─────────────────────────────────────────────── */}
      <div className={shared.stack}>
        {/* Selected files */}
        {hasFiles && (
          <div className={shared.panel}>
            <div className={shared.sectionHeader}>
              <h3 className={shared.heading}>
                Selected Files{" "}
                <span className={shared.muted}>({selectedFiles.length})</span>
              </h3>
              <button
                type="button"
                onClick={clearFiles}
                className={shared.clearButton}
              >
                Clear all
              </button>
            </div>

            <div className={shared.fileList}>
              {selectedFiles.map((file, index) => (
                <div
                  key={`${file.name}-${file.size}-${index}`}
                  className={`${styles.fileRow} ${
                    previewIndex === index ? styles.current : shared.optionIdle
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setPreviewIndex(index)}
                    className={styles.file}
                  >
                    <div className={styles.badge}>
                      <svg
                        className={styles.fileIcon}
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="1.5"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909M3.75 21h16.5A2.25 2.25 0 0022.5 18.75V5.25A2.25 2.25 0 0020.25 3H3.75A2.25 2.25 0 001.5 5.25v13.5A2.25 2.25 0 003.75 21z"
                        />
                      </svg>
                    </div>
                    <div className={shared.fileDetails}>
                      <p className={shared.fileName}>{file.name}</p>
                      <p className={shared.microcopy}>
                        {formatSize(file.size)}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeFile(index)}
                    className={shared.removeButton}
                    aria-label={`Remove ${file.name}`}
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
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Settings */}
        {hasFiles && (
          <div className={shared.panel}>
            <TraceSettings
              potraceOpts={potraceOpts}
              setPotraceOpts={setPotraceOpts}
            />
            {/* Convert button */}
            <button
              type="button"
              onClick={convertFiles}
              disabled={isConverting}
              className={styles.convert}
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
                  d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.455 2.456L21.75 6l-1.036.259a3.375 3.375 0 00-2.455 2.456z"
                />
              </svg>
              {isConverting ? "Converting..." : "Convert with Potrace"}
            </button>
          </div>
        )}

        {/* Progress */}
        {isConverting && (
          <div className={shared.panel}>
            <div className={shared.progressHeader}>
              <span className={shared.label}>Converting...</span>
              <span className={shared.fileSize}>
                {Math.min(progress.fileIndex + 1, progress.total)}/
                {progress.total}
              </span>
            </div>
            <div className={shared.progressTrack}>
              <div
                className={shared.progressFill}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* Results */}
        {hasResults &&
          (() => {
            const successCount = convertedResults.filter(
              (r) => !r.error,
            ).length;
            const failCount = convertedResults.length - successCount;

            return (
              <div className={shared.panel}>
                <div className={shared.sectionHeader}>
                  <div>
                    <h3 className={shared.successTitle}>Conversion Complete</h3>
                    {failCount > 0 && (
                      <p className={styles.warning}>
                        {failCount} file{failCount > 1 ? "s" : ""} failed
                      </p>
                    )}
                  </div>
                  {successCount > 0 && (
                    <button
                      type="button"
                      onClick={downloadAll}
                      disabled={isZipping}
                      className={shared.secondaryButton}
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
                  {convertedResults.map((result, index) => {
                    const originalSize = selectedFiles[index]?.size ?? 0;
                    const outputSize = result.buffer.byteLength;
                    const failed = !!result.error;

                    return (
                      <div
                        key={`${result.name}-${outputSize}-${index}`}
                        className={`${styles.resultRow} ${
                          failed
                            ? previewIndex === index
                              ? styles.failed
                              : styles.errorRow
                            : previewIndex === index
                              ? styles.current
                              : styles.successRow
                        }`}
                        onClick={() => setPreviewIndex(index)}
                      >
                        <div
                          className={`${styles.resultBadge} ${
                            failed ? styles.failedBadge : styles.successBadge
                          }`}
                        >
                          {failed ? (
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
                              className={shared.successIcon}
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
                          {failed ? (
                            <p className={styles.status} title={result.error}>
                              Failed
                            </p>
                          ) : (
                            <p className={shared.microcopy}>
                              {formatSize(originalSize)}
                              <span className={shared.separator}>&rarr;</span>
                              {formatSize(outputSize)}
                            </p>
                          )}
                        </div>
                        {!failed && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              downloadFile(result);
                            }}
                            className={shared.downloadButton}
                          >
                            Save
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
      </div>
    </div>
  );
}

// ── Reusable sub-components ──────────────────────────────────────────────

function PreviewLoadingState() {
  return (
    <div className={styles.error}>
      <div className={styles.spinner} />
      <p className={shared.label}>Rendering preview</p>
      <p className={styles.progressHint}>
        Potrace is retracing the selected image with the latest settings.
      </p>
    </div>
  );
}
