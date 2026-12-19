import { ArrowsClockwiseIcon } from "@phosphor-icons/react/dist/ssr/ArrowsClockwise";
import { CheckIcon } from "@phosphor-icons/react/dist/ssr/Check";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import { ImageIcon } from "@phosphor-icons/react/dist/ssr/Image";
import { UploadSimpleIcon } from "@phosphor-icons/react/dist/ssr/UploadSimple";
import { XIcon } from "@phosphor-icons/react/dist/ssr/X";
import shared from "../ui/Shared.module.css";
import { useFileDrop } from "../../hooks/useFileDrop";
import {
  type DownloadFile,
  toDownloadFile,
  formatSize,
  downloadZip,
  downloadBlob,
} from "../../lib/files";
import { useToolError } from "../../hooks/useToolError";
import { useRestorePreferences } from "../../hooks/useRestorePreferences";
import { useEffect, useState } from "react";

import {
  DEFAULT_IMAGE_CONVERTER_PREFERENCES,
  loadImageConverterPreferences,
  saveImageConverterPreferences,
} from "./preferences";
import styles from "./ImageConverterTool.module.css";

import {
  convertBatch,
  getAvailableOutputFormats,
  cancel,
} from "../../workers/image";
const LOSSY_FORMATS = new Set(["jpg", "psd", "heic", "heif"]);
const FALLBACK_OUTPUT_FORMATS = [
  { ext: "png", label: "PNG" },
  { ext: "jpg", label: "JPEG" },
  { ext: "gif", label: "GIF" },
  { ext: "bmp", label: "BMP" },
  { ext: "tiff", label: "TIFF" },
  { ext: "ico", label: "ICO" },
  { ext: "tga", label: "TGA" },
  { ext: "psd", label: "PSD" },
  { ext: "ppm", label: "PPM" },
  { ext: "pgm", label: "PGM" },
  { ext: "hdr", label: "HDR" },
  { ext: "pcx", label: "PCX" },
];
const INPUT_EXTENSION_PATTERN =
  /\.(heic|heif|psd|tga|bmp|tiff?|ico|pcx|pgm|ppm|hdr|xcf|gif)$/i;
const ACCEPTED_INPUTS =
  "image/*,.heic,.heif,.psd,.tga,.bmp,.tiff,.ico,.pcx,.pgm,.ppm,.hdr,.xcf";

function isAcceptedImage(file: File) {
  return (
    file.type.startsWith("image/") || INPUT_EXTENSION_PATTERN.test(file.name)
  );
}

export default function ImageConverterTool() {
  const { reportError, errorNotice } = useToolError();

  const savedPreferences = DEFAULT_IMAGE_CONVERTER_PREFERENCES;
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [convertedFiles, setConvertedFiles] = useState<DownloadFile[]>([]);
  const [outputFormat, setOutputFormat] = useState(
    savedPreferences.outputFormat,
  );
  const [outputFormats, setOutputFormats] = useState(FALLBACK_OUTPUT_FORMATS);
  const [quality, setQuality] = useState(savedPreferences.quality);
  const [resize, setResize] = useState(savedPreferences.resize);
  const [stripMetadata, setStripMetadata] = useState(
    savedPreferences.stripMetadata,
  );

  const [status, setStatus] = useState<
    "idle" | "loading" | "converting" | "zipping"
  >("idle");
  const isConverting = status === "converting";
  const isZipping = status === "zipping";
  const loading = status === "loading";
  const [progress, setProgress] = useState({ done: 0, total: 0 });

  const hasFiles = selectedFiles.length > 0;
  const showQuality = LOSSY_FORMATS.has(outputFormat);

  useEffect(() => () => cancel(), []);
  useEffect(() => {
    if (!hasFiles) return;
    let cancelled = false;
    setStatus("loading");

    void (async () => {
      try {
        const availableFormats = await getAvailableOutputFormats();
        if (!availableFormats.length || cancelled) {
          return;
        }

        const nextFormats = availableFormats.map((format) => ({
          ext: format.ext,
          label: format.label,
        }));
        setOutputFormats(nextFormats);
        setOutputFormat((prev) => {
          if (nextFormats.some((format) => format.ext === prev)) {
            return prev;
          }
          return nextFormats[0].ext;
        });
      } catch {
        if (!cancelled)
          reportError("Could not load ImageMagick. Choose Convert to retry.");
      } finally {
        if (!cancelled) setStatus("idle");
      }
    })();

    return () => {
      cancelled = true;
      setStatus("idle");
    };
  }, [hasFiles]);

  const preferencesReady = useRestorePreferences(
    loadImageConverterPreferences,
    (value) => {
      setOutputFormat(value.outputFormat);
      setQuality(value.quality);
      setResize(value.resize);
      setStripMetadata(value.stripMetadata);
    },
  );
  useEffect(() => {
    if (!preferencesReady) return;
    saveImageConverterPreferences({
      outputFormat,
      quality,
      resize,
      stripMetadata,
    });
  }, [preferencesReady, outputFormat, quality, resize, stripMetadata]);

  function addFiles(files: File[]) {
    const nextFiles = files.filter(isAcceptedImage);
    if (!nextFiles.length) return;
    setSelectedFiles((prev) => [...prev, ...nextFiles]);
    setConvertedFiles([]);
  }

  const {
    isDragging,
    handleFileInputChange,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  } = useFileDrop(addFiles, isConverting);

  function removeFile(index: number) {
    setConvertedFiles([]);
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  }

  function clearFiles() {
    setSelectedFiles([]);
    setConvertedFiles([]);
    setProgress({ done: 0, total: 0 });
  }

  async function convertFiles() {
    if (!selectedFiles.length || status !== "idle") return;

    reportError("");
    setStatus("converting");
    setProgress({ done: 0, total: selectedFiles.length });
    setConvertedFiles([]);

    try {
      const result = await convertBatch(
        selectedFiles,
        outputFormat,
        {
          quality: showQuality ? quality : undefined,
          resize: resize.trim() || undefined,
          strip: stripMetadata,
        },
        (done, total) => setProgress({ done, total }),
      );
      setConvertedFiles(result.map(toDownloadFile));
    } catch (err: any) {
      if (err?.name !== "AbortError")
        reportError(`Conversion error: ${err?.message ?? String(err)}`);
    } finally {
      setStatus("idle");
    }
  }

  function downloadFile(file: DownloadFile) {
    downloadBlob(file.blob, file.name);
  }

  async function downloadAll() {
    if (!convertedFiles.length || isZipping) return;

    if (convertedFiles.length === 1) {
      downloadFile(convertedFiles[0]);
      return;
    }

    setStatus("zipping");
    try {
      await downloadZip(convertedFiles, "localkit-converted-images.zip");
    } catch (err: any) {
      reportError(`Zip error: ${err?.message ?? String(err)}`);
    } finally {
      setStatus("idle");
    }
  }

  return (
    <div className={shared.toolGrid}>
      {errorNotice}

      <div className={shared.sections}>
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
            aria-label="Choose images to convert"
            multiple
            accept={ACCEPTED_INPUTS}
            className={shared.fileInput}
            onChange={handleFileInputChange}
          />

          <div className={shared.uploadBadge}>
            <UploadSimpleIcon
              aria-hidden="true"
              className={shared.uploadIcon}
            />
          </div>

          <p className={shared.heading}>
            Drop images here or <span className={shared.highlight}>browse</span>
          </p>
          <p className={shared.fileHint}>PNG, JPG, GIF, HEIC, TIFF and more</p>
          <p className={shared.hint}>Convert multiple files at once</p>
        </div>
      </div>

      <div className={shared.stack}>
        {hasFiles && (
          <div className={shared.panel}>
            <div className={shared.sectionHeader}>
              <h3 className={shared.heading}>
                Selected Files{" "}
                <span className={shared.muted}>({selectedFiles.length})</span>
              </h3>
              <button
                type="button"
                disabled={isConverting}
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
                  className={shared.fileRow}
                >
                  <div className={styles.badge}>
                    <ImageIcon aria-hidden="true" className={styles.fileIcon} />
                  </div>
                  <div className={shared.fileDetails}>
                    <p className={shared.fileName}>{file.name}</p>
                    <p className={shared.microcopy}>{formatSize(file.size)}</p>
                  </div>
                  <button
                    type="button"
                    disabled={isConverting}
                    onClick={() => removeFile(index)}
                    className={shared.removeButton}
                    aria-label={`Remove ${file.name}`}
                  >
                    <XIcon aria-hidden="true" className={shared.icon} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {hasFiles && (
          <div className={shared.panel}>
            <h3 className={shared.sectionTitle}>Conversion Settings</h3>

            <div className={shared.stack}>
              <div>
                <label htmlFor="output-format" className={shared.fieldLabel}>
                  Output Format
                </label>
                <select
                  id="output-format"
                  value={outputFormat}
                  onChange={(e) => setOutputFormat(e.target.value)}
                  className={shared.select}
                >
                  {outputFormats.map((format) => (
                    <option key={format.ext} value={format.ext}>
                      {format.label}
                    </option>
                  ))}
                </select>
              </div>

              {showQuality && (
                <div>
                  <label htmlFor="quality-slider" className={shared.labelRow}>
                    <span>Quality</span>
                    <span className={shared.value}>{quality}%</span>
                  </label>
                  <input
                    type="range"
                    id="quality-slider"
                    min="1"
                    max="100"
                    value={quality}
                    onChange={(e) => setQuality(Number(e.target.value))}
                    className={`${styles.qualityRange} ${shared.control}`}
                  />
                </div>
              )}

              <div>
                <label htmlFor="resize-input" className={shared.fieldLabel}>
                  Resize <span className={shared.muted}>(optional)</span>
                </label>
                <input
                  type="text"
                  id="resize-input"
                  placeholder="e.g. 800x600 or 50%"
                  value={resize}
                  onChange={(e) => setResize(e.target.value)}
                  className={styles.resize}
                />
              </div>

              <label className={shared.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={stripMetadata}
                  onChange={(e) => setStripMetadata(e.target.checked)}
                  className={shared.visuallyHidden}
                />
                <div
                  className={`${shared.checkbox} ${
                    stripMetadata ? styles.checked : shared.inactive
                  }`}
                >
                  <CheckIcon
                    aria-hidden="true"
                    className={`${shared.checkIcon} ${stripMetadata ? shared.block : shared.hidden}`}
                  />
                </div>
                <span className={shared.description}>
                  Strip metadata (EXIF, etc.)
                </span>
              </label>
            </div>

            <button
              type="button"
              onClick={convertFiles}
              disabled={status !== "idle"}
              className={styles.convert}
            >
              <ArrowsClockwiseIcon aria-hidden="true" className={shared.icon} />
              {loading
                ? "Loading ImageMagick…"
                : isConverting
                  ? "Converting..."
                  : "Convert"}
            </button>
          </div>
        )}

        {isConverting && (
          <button type="button" onClick={cancel} className={styles.cancel}>
            Cancel conversion
          </button>
        )}
        {isConverting && (
          <div className={shared.panel}>
            <div className={shared.progressHeader}>
              <span className={shared.label}>Converting...</span>
              <span className={shared.fileSize}>
                {progress.done}/{progress.total}
              </span>
            </div>
            <div className={shared.progressTrack}>
              <div
                className={shared.progressFill}
                style={{
                  width: `${progress.total ? Math.round((progress.done / progress.total) * 100) : 0}%`,
                }}
              />
            </div>
          </div>
        )}

        {convertedFiles.length > 0 && (
          <div className={shared.panel}>
            <div className={shared.sectionHeader}>
              <h3 className={shared.successTitle}>Conversion Complete</h3>
              <button
                type="button"
                onClick={downloadAll}
                disabled={isZipping}
                className={shared.secondaryButton}
              >
                <DownloadSimpleIcon
                  aria-hidden="true"
                  className={shared.actionIcon}
                />
                {isZipping ? "Zipping..." : "Download ZIP"}
              </button>
            </div>

            <div className={shared.stackSmall}>
              {convertedFiles.map((file, index) => {
                const originalSize = selectedFiles[index]?.size ?? 0;
                const outputSize = file.blob.size;
                const delta =
                  originalSize > 0
                    ? ((outputSize - originalSize) / originalSize) * 100
                    : 0;
                const shrank = delta < -1;
                const grew = delta > 1;

                return (
                  <div
                    key={`${file.name}-${outputSize}-${index}`}
                    className={shared.resultRow}
                  >
                    <div className={shared.resultBadge}>
                      <CheckIcon
                        aria-hidden="true"
                        className={shared.successIcon}
                      />
                    </div>
                    <div className={shared.fileDetails}>
                      <p className={shared.fileName}>{file.name}</p>
                      <p className={shared.microcopy}>
                        {formatSize(originalSize)}
                        <span className={shared.separator}>&rarr;</span>
                        {formatSize(outputSize)}
                        {(shrank || grew) && (
                          <span
                            className={`${styles.change} ${shrank ? shared.success : styles.increase}`}
                          >
                            ({delta > 0 ? "+" : ""}
                            {Math.round(delta)}%)
                          </span>
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => downloadFile(convertedFiles[index])}
                      className={shared.downloadButton}
                    >
                      Save
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
