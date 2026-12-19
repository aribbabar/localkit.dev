import shared from "../ui/Shared.module.css";
import styles from "./VideoConverterTool.module.css";
import { useFileDrop } from "../../hooks/useFileDrop";
import { formatSize, downloadZip, downloadBlob } from "../../lib/files";
import { useToolError } from "../../hooks/useToolError";
import { useEffect, useRef, useState } from "react";
import type {
  ConversionMode,
  ConvertedVideoFile,
  FFmpegEngine,
  VideoConvertOptions,
} from "../../lib/ffmpeg";

let ffmpegLib: typeof import("../../lib/ffmpeg") | null = null;

async function getFFmpegLib() {
  if (!ffmpegLib) {
    ffmpegLib = await import("../../lib/ffmpeg");
  }
  return ffmpegLib;
}

function formatStrategy(file: ConvertedVideoFile): string {
  return file.strategy === "transcode" ? "Transcoded" : "Converted";
}

function getConvertedFileSize(file: ConvertedVideoFile): number {
  return file.buffer?.byteLength ?? file.blob.size;
}

function formatMs(value?: number): string {
  if (value === undefined) return "";
  return `${Math.round(value)} ms`;
}

export default function VideoConverterTool() {
  const { reportError, errorNotice } = useToolError();

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [convertedFiles, setConvertedFiles] = useState<ConvertedVideoFile[]>(
    [],
  );

  const [isConverting, setIsConverting] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [loadingFFmpeg, setLoadingFFmpeg] = useState(false);
  const [warmingFFmpeg, setWarmingFFmpeg] = useState(false);
  const [ffmpegEngine, setFfmpegEngine] = useState<FFmpegEngine | null>(null);
  const [canUseThreads, setCanUseThreads] = useState(true);
  const [progress, setProgress] = useState({
    fileIndex: 0,
    fileProgress: 0,
    total: 0,
  });
  const [logs, setLogs] = useState<string[]>([]);
  const [showLogs, setShowLogs] = useState(false);
  const logBufferRef = useRef<string[]>([]);
  const logFlushTimerRef = useRef<number | null>(null);
  const warmPromiseRef = useRef<Promise<void> | null>(null);

  // Conversion options
  const [outputFormat, setOutputFormat] = useState("mp4");
  const [conversionMode, setConversionMode] = useState<ConversionMode>("fast");
  const [quality, setQuality] = useState("23");
  const [resolution, setResolution] = useState("");
  const [frameRate, setFrameRate] = useState(0);
  const [audioBitrate, setAudioBitrate] = useState("");
  const [preset, setPreset] = useState("medium");
  const [muteAudio, setMuteAudio] = useState(false);

  const hasFiles = selectedFiles.length > 0;

  useEffect(() => {
    setCanUseThreads(
      typeof SharedArrayBuffer !== "undefined" && window.crossOriginIsolated,
    );
    return () => {
      if (logFlushTimerRef.current !== null) {
        window.clearTimeout(logFlushTimerRef.current);
      }
    };
  }, []);

  function flushLogs() {
    if (!logBufferRef.current.length) return;
    const next = logBufferRef.current;
    logBufferRef.current = [];
    setLogs((prev) => [...prev, ...next].slice(-200));
  }

  function enqueueLog(message: string) {
    logBufferRef.current.push(message);
    if (logFlushTimerRef.current !== null) return;
    logFlushTimerRef.current = window.setTimeout(() => {
      logFlushTimerRef.current = null;
      flushLogs();
    }, 150);
  }

  async function warmEngine() {
    if (warmPromiseRef.current) return warmPromiseRef.current;
    setWarmingFFmpeg(true);
    warmPromiseRef.current = getFFmpegLib()
      .then((lib) =>
        lib.warmFFmpeg((message) => {
          enqueueLog(message);
        }),
      )
      .then((engine) => {
        setFfmpegEngine(engine);
      })
      .catch((err: any) => {
        enqueueLog(`FFmpeg warmup failed: ${err?.message ?? String(err)}`);
        warmPromiseRef.current = null;
      })
      .finally(() => {
        setWarmingFFmpeg(false);
      });
    return warmPromiseRef.current;
  }

  async function addFiles(files: File[]) {
    const lib = await getFFmpegLib();
    const accepted = files.filter(lib.isAcceptedVideo);
    if (!accepted.length) return;
    setSelectedFiles((prev) => [...prev, ...accepted]);
    setConvertedFiles([]);
    void warmEngine();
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
  }

  function clearFiles() {
    setSelectedFiles([]);
    setConvertedFiles([]);
    setProgress({ fileIndex: 0, fileProgress: 0, total: 0 });
    setLogs([]);
  }

  async function convertFiles() {
    if (!selectedFiles.length || isConverting) return;

    reportError("");
    setIsConverting(true);
    setLoadingFFmpeg(true);
    setConvertedFiles([]);
    setLogs([]);
    logBufferRef.current = [];
    setProgress({ fileIndex: 0, fileProgress: 0, total: selectedFiles.length });

    try {
      const lib = await getFFmpegLib();
      if (warmPromiseRef.current) {
        await warmPromiseRef.current;
      }

      const isAudioOutput = lib.isAudioOnlyFormat(outputFormat);
      const selectedPreset =
        outputFormat === "gif" || outputFormat === "webm"
          ? undefined
          : conversionMode === "fast"
            ? "ultrafast"
            : conversionMode === "small"
              ? "slow"
              : preset;

      const options: VideoConvertOptions = {
        format: outputFormat,
        mode: conversionMode,
        quality: isAudioOutput ? undefined : quality,
        resolution: isAudioOutput ? undefined : resolution,
        frameRate: isAudioOutput ? undefined : frameRate,
        audioBitrate: audioBitrate || undefined,
        preset: selectedPreset,
        muteAudio: isAudioOutput ? false : muteAudio,
      };
      setLoadingFFmpeg(false);

      const results = await lib.convertBatch(
        selectedFiles,
        options,
        (fileIndex, fileProgress, total) => {
          setProgress({ fileIndex, fileProgress, total });
        },
        (message) => {
          enqueueLog(message);
        },
      );

      flushLogs();
      setFfmpegEngine(lib.getSelectedFFmpegEngine());
      setConvertedFiles(results);
    } catch (err: any) {
      reportError(`Conversion error: ${err?.message ?? String(err)}`);
    } finally {
      setIsConverting(false);
      setLoadingFFmpeg(false);
    }
  }

  function downloadFile(file: ConvertedVideoFile) {
    downloadBlob(file.blob, file.name);
  }

  async function downloadAll() {
    if (!convertedFiles.length || isZipping) return;

    if (convertedFiles.length === 1) {
      downloadFile(convertedFiles[0]);
      return;
    }

    setIsZipping(true);
    try {
      await downloadZip(convertedFiles, "localkit-converted-videos.zip");
    } catch (err: any) {
      reportError(`Zip error: ${err?.message ?? String(err)}`);
    } finally {
      setIsZipping(false);
    }
  }

  const lib = ffmpegLib;
  const VIDEO_FORMATS = lib?.VIDEO_FORMATS ?? [
    { ext: "mp4", label: "MP4", mime: "video/mp4" },
    { ext: "webm", label: "WebM", mime: "video/webm" },
    { ext: "avi", label: "AVI", mime: "video/x-msvideo" },
    { ext: "mkv", label: "MKV", mime: "video/x-matroska" },
    { ext: "mov", label: "MOV", mime: "video/quicktime" },
    { ext: "flv", label: "FLV", mime: "video/x-flv" },
    { ext: "ogv", label: "OGV", mime: "video/ogg" },
    { ext: "ts", label: "TS", mime: "video/mp2t" },
    { ext: "gif", label: "GIF", mime: "image/gif" },
    { ext: "mp3", label: "MP3 (audio)", mime: "audio/mpeg" },
    { ext: "wav", label: "WAV (audio)", mime: "audio/wav" },
    { ext: "ogg", label: "OGG (audio)", mime: "audio/ogg" },
    { ext: "aac", label: "AAC (audio)", mime: "audio/aac" },
    { ext: "flac", label: "FLAC (audio)", mime: "audio/flac" },
  ];
  const QUALITY_PRESETS = lib?.QUALITY_PRESETS ?? [
    { value: "18", label: "High (CRF 18)" },
    { value: "23", label: "Medium (CRF 23)" },
    { value: "28", label: "Low (CRF 28)" },
    { value: "35", label: "Very Low (CRF 35)" },
  ];
  const RESOLUTION_OPTIONS = lib?.RESOLUTION_OPTIONS ?? [
    { value: "", label: "Original" },
    { value: "1920x1080", label: "1080p" },
    { value: "1280x720", label: "720p" },
    { value: "854x480", label: "480p" },
    { value: "640x360", label: "360p" },
  ];
  const FRAMERATE_OPTIONS = lib?.FRAMERATE_OPTIONS ?? [
    { value: 0, label: "Original" },
    { value: 60, label: "60 fps" },
    { value: 30, label: "30 fps" },
    { value: 24, label: "24 fps" },
    { value: 15, label: "15 fps" },
  ];
  const AUDIO_BITRATE_OPTIONS = lib?.AUDIO_BITRATE_OPTIONS ?? [
    { value: "", label: "Default" },
    { value: "320k", label: "320 kbps" },
    { value: "256k", label: "256 kbps" },
    { value: "192k", label: "192 kbps" },
    { value: "128k", label: "128 kbps" },
    { value: "96k", label: "96 kbps" },
    { value: "64k", label: "64 kbps" },
  ];
  const PRESET_OPTIONS = lib?.PRESET_OPTIONS ?? [
    { value: "ultrafast", label: "Ultrafast" },
    { value: "fast", label: "Fast" },
    { value: "medium", label: "Medium" },
    { value: "slow", label: "Slow (better compression)" },
  ];
  const CONVERSION_MODE_OPTIONS = lib?.CONVERSION_MODE_OPTIONS ?? [
    { value: "fast", label: "Fast", description: "Faster transcode" },
    { value: "balanced", label: "Balanced", description: "Re-encode normally" },
    { value: "small", label: "Small", description: "Prefer compression" },
  ];

  const isAudioOnly =
    lib?.isAudioOnlyFormat(outputFormat) ??
    ["mp3", "wav", "ogg", "aac", "flac"].includes(outputFormat);

  const overallProgress =
    progress.total > 0
      ? ((progress.fileIndex + progress.fileProgress) / progress.total) * 100
      : 0;

  return (
    <div className={shared.toolGrid}>
      {errorNotice}

      <div className={shared.sections}>
        {/* Drop zone */}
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
            accept="video/*,.mp4,.webm,.avi,.mkv,.mov,.flv,.ogv,.ts,.mpeg,.mpg,.3gp,.wmv,.m4v"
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
            Drop videos here or <span className={styles.accent}>browse</span>
          </p>
          <p className={shared.fileHint}>
            MP4, WebM, AVI, MKV, MOV, FLV, OGV, TS, and more
          </p>
          <p className={shared.hint}>
            Multiple files supported for batch conversion
          </p>
        </div>

        {/* FFmpeg log viewer */}
        {(isConverting || logs.length > 0) && (
          <div className={styles.logPanel}>
            <button
              type="button"
              onClick={() => setShowLogs(!showLogs)}
              className={styles.toggle}
            >
              <span>FFmpeg Output</span>
              <svg
                className={`${styles.chevron} ${showLogs ? shared.expanded : ""}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19 9l-7 7-7-7"
                />
              </svg>
            </button>
            {showLogs && (
              <pre className={styles.logs}>
                {logs.length ? logs.join("\n") : "Waiting for output..."}
              </pre>
            )}
          </div>
        )}
      </div>

      {/* Right sidebar */}
      <div className={shared.stack}>
        {/* Selected files panel */}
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
                  className={shared.fileRow}
                >
                  <div className={styles.fileBadge}>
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
                        d="m15.75 10.5 4.72-4.72a.75.75 0 0 1 1.28.53v11.38a.75.75 0 0 1-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 0 0 2.25-2.25v-9a2.25 2.25 0 0 0-2.25-2.25h-9A2.25 2.25 0 0 0 2.25 7.5v9a2.25 2.25 0 0 0 2.25 2.25Z"
                      />
                    </svg>
                  </div>
                  <div className={shared.fileDetails}>
                    <p className={shared.fileName}>{file.name}</p>
                    <p className={shared.microcopy}>{formatSize(file.size)}</p>
                  </div>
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

        {/* Conversion settings */}
        {hasFiles && (
          <div className={shared.panel}>
            <h3 className={shared.sectionTitle}>Conversion Settings</h3>

            <div className={shared.stack}>
              {/* Output format */}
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
                  <optgroup label="Video">
                    {VIDEO_FORMATS.filter(
                      (f) => !f.mime.startsWith("audio/"),
                    ).map((format) => (
                      <option key={format.ext} value={format.ext}>
                        {format.label}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Audio (extract)">
                    {VIDEO_FORMATS.filter((f) =>
                      f.mime.startsWith("audio/"),
                    ).map((format) => (
                      <option key={format.ext} value={format.ext}>
                        {format.label}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>

              {/* Conversion mode */}
              <div>
                <label className={shared.fieldLabel}>Conversion Mode</label>
                <div className={styles.choices}>
                  {CONVERSION_MODE_OPTIONS.map((mode) => (
                    <button
                      key={mode.value}
                      type="button"
                      onClick={() =>
                        setConversionMode(mode.value as ConversionMode)
                      }
                      className={`${styles.option} ${
                        conversionMode === mode.value
                          ? styles.active
                          : styles.idle
                      }`}
                      title={mode.description}
                    >
                      <span className={styles.label}>{mode.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Video-only settings */}
              {!isAudioOnly && (
                <>
                  {/* Quality */}
                  <div>
                    <label htmlFor="quality" className={shared.fieldLabel}>
                      Quality
                    </label>
                    <select
                      id="quality"
                      value={quality}
                      onChange={(e) => setQuality(e.target.value)}
                      className={shared.select}
                    >
                      {QUALITY_PRESETS.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Resolution */}
                  <div>
                    <label htmlFor="resolution" className={shared.fieldLabel}>
                      Resolution
                    </label>
                    <select
                      id="resolution"
                      value={resolution}
                      onChange={(e) => setResolution(e.target.value)}
                      className={shared.select}
                    >
                      {RESOLUTION_OPTIONS.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Frame rate */}
                  <div>
                    <label htmlFor="framerate" className={shared.fieldLabel}>
                      Frame Rate
                    </label>
                    <select
                      id="framerate"
                      value={frameRate}
                      onChange={(e) => setFrameRate(Number(e.target.value))}
                      className={shared.select}
                    >
                      {FRAMERATE_OPTIONS.map((fr) => (
                        <option key={fr.value} value={fr.value}>
                          {fr.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Encoding preset */}
                  {outputFormat !== "gif" && outputFormat !== "webm" && (
                    <div>
                      <label htmlFor="preset" className={shared.fieldLabel}>
                        Encoding Speed
                      </label>
                      <select
                        id="preset"
                        value={preset}
                        onChange={(e) => setPreset(e.target.value)}
                        className={shared.select}
                      >
                        {PRESET_OPTIONS.map((p) => (
                          <option key={p.value} value={p.value}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Mute audio */}
                  <label className={shared.checkboxLabel}>
                    <input
                      type="checkbox"
                      checked={muteAudio}
                      onChange={(e) => setMuteAudio(e.target.checked)}
                      className={shared.visuallyHidden}
                    />
                    <div
                      className={`${shared.checkbox} ${
                        muteAudio ? styles.checked : shared.inactive
                      }`}
                    >
                      <svg
                        className={`${styles.checkIcon} ${muteAudio ? shared.block : shared.hidden}`}
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="3"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M4.5 12.75l6 6 9-13.5"
                        />
                      </svg>
                    </div>
                    <span className={shared.description}>
                      Remove audio track
                    </span>
                  </label>
                </>
              )}

              {/* Audio bitrate (shown for all except muted) */}
              {!muteAudio && (
                <div>
                  <label htmlFor="audio-bitrate" className={shared.fieldLabel}>
                    Audio Bitrate{" "}
                    <span className={shared.muted}>(optional)</span>
                  </label>
                  <select
                    id="audio-bitrate"
                    value={audioBitrate}
                    onChange={(e) => setAudioBitrate(e.target.value)}
                    className={shared.select}
                  >
                    {AUDIO_BITRATE_OPTIONS.map((ab) => (
                      <option key={ab.value} value={ab.value}>
                        {ab.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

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
                  d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182M2.985 19.644l3.181-3.182"
                />
              </svg>
              {isConverting
                ? loadingFFmpeg
                  ? "Loading FFmpeg..."
                  : "Converting..."
                : warmingFFmpeg
                  ? "Warming FFmpeg..."
                  : "Convert"}
            </button>
            {hasFiles && !canUseThreads && (
              <p className={styles.hint}>
                Running single-threaded because cross-origin isolation is not
                available in this browser session.
              </p>
            )}
            {ffmpegEngine && (
              <p className={styles.note}>Engine ready: {ffmpegEngine}</p>
            )}
          </div>
        )}

        {/* Progress */}
        {isConverting && (
          <div className={shared.panel}>
            <div className={shared.progressHeader}>
              <span className={shared.label}>
                {loadingFFmpeg ? "Loading FFmpeg WASM..." : "Converting..."}
              </span>
              <span className={shared.fileSize}>
                {progress.fileIndex}/{progress.total}
              </span>
            </div>
            <div className={shared.progressTrack}>
              <div
                className={styles.progress}
                style={{
                  width: `${Math.round(overallProgress)}%`,
                }}
              />
            </div>
            {!loadingFFmpeg && (
              <p className={styles.note}>
                File {Math.min(progress.fileIndex + 1, progress.total)} of{" "}
                {progress.total}
                {progress.fileProgress > 0 &&
                  ` — ${Math.round(progress.fileProgress * 100)}%`}
              </p>
            )}
          </div>
        )}

        {/* Converted files */}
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
                  : convertedFiles.length > 1
                    ? "Download ZIP"
                    : "Download"}
              </button>
            </div>

            <div className={shared.stackSmall}>
              {convertedFiles.map((file, index) => (
                <div
                  key={`${file.name}-${getConvertedFileSize(file)}-${index}`}
                  className={shared.resultRow}
                >
                  <div className={shared.resultBadge}>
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
                  </div>
                  <div className={shared.fileDetails}>
                    <p className={shared.fileName}>{file.name}</p>
                    <p className={shared.microcopy}>
                      {formatSize(getConvertedFileSize(file))} ·{" "}
                      {formatStrategy(file)}
                      {file.timings.totalMs
                        ? ` · ${formatMs(file.timings.totalMs)}`
                        : ""}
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
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
