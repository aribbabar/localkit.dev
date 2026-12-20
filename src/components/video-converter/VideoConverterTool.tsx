import {
  VIDEO_FORMATS,
  QUALITY_PRESETS,
  RESOLUTION_OPTIONS,
  FRAMERATE_OPTIONS,
  AUDIO_BITRATE_OPTIONS,
  PRESET_OPTIONS,
  CONVERSION_MODE_OPTIONS,
  ACCEPTED_VIDEO_INPUT,
  isAudioOnlyFormat,
} from "../../lib/video-options";
import { FormField } from "../ui/FormField";
import { Button } from "../ui/Button";
import { Progress } from "../ui/Progress";
import { errorMessage } from "../../lib/errors";
import { ArrowsClockwiseIcon } from "@phosphor-icons/react/dist/ssr/ArrowsClockwise";
import { CaretDownIcon } from "@phosphor-icons/react/dist/ssr/CaretDown";
import { CheckIcon } from "@phosphor-icons/react/dist/ssr/Check";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import shared from "../ui/Shared.module.css";
import styles from "./VideoConverterTool.module.css";
import ConverterWorkspace from "../ui/ConverterWorkspace";
import { formatSize, downloadZip, downloadBlob } from "../../lib/files";
import { useToolError } from "../../hooks/useToolError";
import { useEffect, useRef, useState } from "react";
import type {
  ConversionMode,
  ConvertedVideoFile,
  FFmpegEngine,
  VideoConvertOptions,
} from "../../lib/ffmpeg";

const getFFmpegLib = () => import("../../lib/ffmpeg");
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

  const [phase, setPhase] = useState<
    "idle" | "loading" | "converting" | "zipping"
  >("idle");
  const loadingFFmpeg = phase === "loading";
  const isConverting = loadingFFmpeg || phase === "converting";
  const isZipping = phase === "zipping";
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
      .catch((err: unknown) => {
        enqueueLog(`FFmpeg warmup failed: ${errorMessage(err)}`);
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

  function removeFile(index: number) {
    setConvertedFiles([]);
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  }

  function clearFiles() {
    setSelectedFiles([]);
    setConvertedFiles([]);
    setProgress({ fileIndex: 0, fileProgress: 0, total: 0 });
    setLogs([]);
  }

  async function convertFiles() {
    if (!selectedFiles.length || phase !== "idle") return;

    reportError("");
    setPhase("loading");
    setConvertedFiles([]);
    setLogs([]);
    logBufferRef.current = [];
    setProgress({ fileIndex: 0, fileProgress: 0, total: selectedFiles.length });

    try {
      const lib = await getFFmpegLib();
      if (warmPromiseRef.current) {
        await warmPromiseRef.current;
      }

      const selectedPreset = !supportsPreset
        ? undefined
        : conversionMode === "fast"
          ? "ultrafast"
          : conversionMode === "small"
            ? "slow"
            : preset;

      const options: VideoConvertOptions = {
        format: outputFormat,
        mode: conversionMode,
        quality: isAudioOnly || isGif ? undefined : quality,
        resolution: isAudioOnly ? undefined : resolution,
        frameRate: isAudioOnly ? undefined : frameRate,
        audioBitrate: includeAudio && audioBitrate ? audioBitrate : undefined,
        preset: selectedPreset,
        muteAudio: !includeAudio,
      };
      setPhase("converting");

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
    } catch (err: unknown) {
      reportError(`Conversion error: ${errorMessage(err)}`);
    } finally {
      setPhase("idle");
    }
  }

  function downloadFile(file: ConvertedVideoFile) {
    downloadBlob(file.blob, file.name);
  }

  async function downloadAll() {
    if (convertedFiles.length < 2 || phase !== "idle") return;

    setPhase("zipping");
    try {
      await downloadZip(convertedFiles, "localkit-converted-videos.zip");
    } catch (err: unknown) {
      reportError(`Zip error: ${errorMessage(err)}`);
    } finally {
      setPhase("idle");
    }
  }

  const isAudioOnly = isAudioOnlyFormat(outputFormat);
  const isGif = outputFormat === "gif";
  const includeAudio = !isGif && (isAudioOnly || !muteAudio);
  const supportsPreset = !isAudioOnly && !isGif && outputFormat !== "webm";
  const overallProgress =
    progress.total > 0
      ? ((progress.fileIndex + progress.fileProgress) / progress.total) * 100
      : 0;

  return (
    <div className={shared.toolGrid}>
      {errorNotice}

      <ConverterWorkspace
        kind="video"
        files={selectedFiles}
        accept={ACCEPTED_VIDEO_INPUT}
        hint="MP4, WebM, AVI, MKV, MOV, FLV, OGV, TS, and more"
        disabled={phase !== "idle"}
        onAdd={addFiles}
        onClear={clearFiles}
        onRemove={removeFile}
      >
        <div className={shared.panel}>
          <h2 className={shared.sectionTitle}>Conversion settings</h2>

          <div className={shared.stack}>
            {/* Output format */}
            <FormField id="output-format" label="Output Format">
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
                  {VIDEO_FORMATS.filter((f) => f.mime.startsWith("audio/")).map(
                    (format) => (
                      <option key={format.ext} value={format.ext}>
                        {format.label}
                      </option>
                    ),
                  )}
                </optgroup>
              </select>
            </FormField>

            {supportsPreset && (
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
                      aria-pressed={conversionMode === mode.value}
                      title={mode.description}
                    >
                      <span className={styles.label}>{mode.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <details className={styles.advanced}>
              <summary className={styles.toggle}>
                Advanced settings{" "}
                <CaretDownIcon aria-hidden="true" className={styles.chevron} />
              </summary>
              <div className={styles.advancedFields}>
                {!isAudioOnly && (
                  <>
                    {!isGif && (
                      <FormField id="quality" label="Quality">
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
                      </FormField>
                    )}
                    <FormField id="resolution" label="Resolution">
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
                    </FormField>

                    {/* Frame rate */}
                    <FormField id="framerate" label="Frame Rate">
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
                    </FormField>

                    {/* Encoding preset */}
                    {supportsPreset && conversionMode === "balanced" && (
                      <FormField id="preset" label="Encoding Speed">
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
                      </FormField>
                    )}

                    {!isGif && (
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
                          <CheckIcon
                            aria-hidden="true"
                            className={`${styles.checkIcon} ${muteAudio ? shared.block : shared.hidden}`}
                          />
                        </div>
                        <span className={shared.description}>
                          Remove audio track
                        </span>
                      </label>
                    )}
                  </>
                )}

                {includeAudio && (
                  <div>
                    <label
                      htmlFor="audio-bitrate"
                      className={shared.fieldLabel}
                    >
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
            </details>
          </div>

          {/* Convert button */}
          <Button
            type="button"
            onClick={convertFiles}
            disabled={phase !== "idle"}
            variant="primary"
            accent="blue"
            busy={isConverting}
          >
            <ArrowsClockwiseIcon aria-hidden="true" className={shared.icon} />
            {isConverting
              ? loadingFFmpeg
                ? "Loading FFmpeg..."
                : "Converting..."
              : warmingFFmpeg
                ? "Warming FFmpeg..."
                : "Convert"}
          </Button>
        </div>
      </ConverterWorkspace>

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
          <Progress
            label="Converting"
            fillClassName={styles.progress}
            value={overallProgress}
          />
          {!loadingFFmpeg && (
            <p className={styles.note}>
              File {Math.min(progress.fileIndex + 1, progress.total)} of{" "}
              {progress.total}
              {progress.fileProgress > 0 &&
                ` · ${Math.round(progress.fileProgress * 100)}%`}
            </p>
          )}
        </div>
      )}

      {/* Converted files */}
      {convertedFiles.length > 0 && (
        <div className={shared.panel}>
          <div className={shared.sectionHeader}>
            <h3 className={shared.successTitle}>Conversion Complete</h3>
            {convertedFiles.length > 1 && (
              <Button type="button" onClick={downloadAll} busy={isZipping}>
                <DownloadSimpleIcon
                  aria-hidden="true"
                  className={shared.actionIcon}
                />
                {isZipping ? "Zipping..." : "Download ZIP"}
              </Button>
            )}
          </div>

          <div className={shared.stackSmall}>
            {convertedFiles.map((file, index) => (
              <div
                key={`${file.name}-${getConvertedFileSize(file)}-${index}`}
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
                    {formatSize(getConvertedFileSize(file))} ·{" "}
                    {formatStrategy(file)}
                    {file.timings.totalMs
                      ? ` · ${formatMs(file.timings.totalMs)}`
                      : ""}
                  </p>
                </div>
                <Button
                  type="button"
                  onClick={() => downloadFile(convertedFiles[index])}
                  variant="download"
                >
                  Save
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
      {/* FFmpeg log viewer */}
      {hasFiles && (isConverting || logs.length > 0 || ffmpegEngine) && (
        <div className={styles.logPanel}>
          <button
            type="button"
            aria-expanded={showLogs}
            onClick={() => setShowLogs(!showLogs)}
            className={styles.toggle}
          >
            <span>FFmpeg Output{ffmpegEngine && ` · ${ffmpegEngine}`}</span>
            <CaretDownIcon
              aria-hidden="true"
              className={`${styles.chevron} ${showLogs ? shared.expanded : ""}`}
            />
          </button>
          {showLogs && !canUseThreads && (
            <p className={styles.hint}>
              Running single-threaded because cross-origin isolation is not
              available in this browser session.
            </p>
          )}
          {showLogs && (
            <pre className={styles.logs}>
              {logs.length ? logs.join("\n") : "Waiting for output..."}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}
