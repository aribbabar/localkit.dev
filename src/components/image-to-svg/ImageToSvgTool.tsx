import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import { PlusIcon } from "@phosphor-icons/react/dist/ssr/Plus";
import { UploadSimpleIcon } from "@phosphor-icons/react/dist/ssr/UploadSimple";
import { XIcon } from "@phosphor-icons/react/dist/ssr/X";
import { useState, useEffect, useRef } from "react";
import { useFileDrop } from "../../hooks/useFileDrop";
import { useRestorePreferences } from "../../hooks/useRestorePreferences";
import { useToolError } from "../../hooks/useToolError";
import { useObjectUrl } from "../../hooks/useObjectUrl";
import { downloadBlob, downloadZip, formatSize } from "../../lib/files";
import { defaults } from "../../lib/image-to-svg";
import {
  loadImageToSvgPreferences,
  saveImageToSvgPreferences,
} from "./preferences";
import TraceSettings from "./TraceSettings";
import TracePreview from "./TracePreview";
import { useTracing } from "./useTracing";
import shared from "../ui/Shared.module.css";
import styles from "./ImageToSvgTool.module.css";

const accept =
  "image/png,image/jpeg,image/gif,image/bmp,image/webp,image/tiff,image/avif";
function Thumb({ file }: { file: File }) {
  const url = useObjectUrl(file);
  return url ? <img src={url} alt="" /> : null;
}

export default function ImageToSvgTool() {
  const [files, setFiles] = useState<File[]>([]);
  const [index, select] = useState(0);
  const [settings, change] = useState(defaults);
  const [zipping, setZipping] = useState(false);
  const { errorNotice, reportError } = useToolError();
  const picker = useRef<HTMLInputElement>(null);
  const ready = useRestorePreferences(loadImageToSvgPreferences, change);
  useEffect(() => {
    if (ready) saveImageToSvgPreferences(settings);
  }, [settings, ready]);
  const file = files[index];
  const { entries, pending, paused, setPaused, retryFile } = useTracing(
    files,
    file,
    settings,
    ready,
  );
  const results = entries.flatMap((e) => (e?.result ? [e.result] : []));
  const entry = entries[index];
  const result = entry?.result;
  const current = result ?? entry?.draft;
  const batch = files.length > 1;
  const drop = useFileDrop((incoming) => {
    const images = incoming.filter(
      (f) =>
        accept.split(",").includes(f.type) ||
        /\.(png|jpe?g|gif|bmp|webp|tiff?|avif)$/i.test(f.name),
    );
    reportError(
      images.length !== incoming.length
        ? "Choose a supported raster image."
        : "",
    );
    if (images.length) {
      select(files.length);
      setFiles([...files, ...images]);
      setPaused(false);
    }
  }, zipping);
  function remove(i: number) {
    setFiles(files.filter((_, at) => at !== i));
    select(
      Math.max(0, index - (i < index || index === files.length - 1 ? 1 : 0)),
    );
    reportError("");
  }
  async function zip() {
    setZipping(true);
    try {
      await downloadZip(results, "localkit-image-to-svg.zip");
      if (results.length !== files.length)
        reportError(
          "The ZIP includes " +
            results.length +
            " of " +
            files.length +
            " files. Failed images were skipped.",
        );
    } catch {
      reportError("Could not create the ZIP. Try a smaller batch.");
    } finally {
      setZipping(false);
    }
  }
  return (
    <div
      className={styles.tool}
      data-dragging={drop.isDragging}
      onDragOver={drop.handleDragOver}
      onDragLeave={drop.handleDragLeave}
      onDrop={drop.handleDrop}
    >
      <input
        ref={picker}
        type="file"
        multiple
        hidden
        accept={accept}
        onChange={drop.handleFileInputChange}
      />
      {errorNotice}
      {!file ? (
        <button
          className={
            shared.dropZone +
            " " +
            (drop.isDragging ? shared.dragActive : shared.dragIdle)
          }
          onClick={() => picker.current?.click()}
        >
          <span className={shared.uploadBadge}>
            <UploadSimpleIcon className={shared.uploadIcon} />
          </span>
          <span className={shared.heading}>
            Drop images here or <span className={shared.highlight}>browse</span>
          </span>
          <span className={shared.fileHint}>
            PNG, JPG, GIF, BMP, WebP, TIFF, AVIF
          </span>
        </button>
      ) : (
        <>
          <div className={styles.bar} data-batch={batch}>
            <button
              className={styles.button}
              onClick={() => picker.current?.click()}
              disabled={zipping}
            >
              <PlusIcon />
              Add images
            </button>
            <button
              className={shared.clearButton}
              onClick={() => {
                setFiles([]);
                select(0);
                reportError("");
                setPaused(false);
              }}
            >
              Clear
            </button>
            <span className={styles.name}>
              {batch
                ? results.length + " of " + files.length + " ready"
                : file.name}
            </span>
            {pending && (
              <button
                className={styles.text}
                onClick={() => setPaused(!paused)}
              >
                {paused ? "Resume" : "Cancel"}
              </button>
            )}
            <div className={styles.downloads}>
              {batch && (
                <button
                  className={styles.button}
                  disabled={pending || !results.length || zipping}
                  onClick={zip}
                >
                  <DownloadSimpleIcon />
                  {zipping ? "Creating ZIP…" : "Download ZIP"}
                </button>
              )}
              <button
                className={styles.button + " " + styles.primary}
                disabled={!result}
                onClick={() => result && downloadBlob(result.blob, result.name)}
              >
                <DownloadSimpleIcon />
                Download SVG
              </button>
            </div>
          </div>
          {batch && (
            <div className={styles.files}>
              {files.map((item, i) => (
                <div className={styles.file} data-active={index === i} key={i}>
                  <button aria-pressed={index === i} onClick={() => select(i)}>
                    <Thumb file={item} />
                    <span className={styles.name}>{item.name}</span>
                    {entries[i]?.error && (
                      <span className={styles.error}>Failed</span>
                    )}
                  </button>
                  <button
                    className={styles.icon}
                    aria-label={"Remove " + item.name}
                    onClick={() => remove(i)}
                  >
                    <XIcon />
                  </button>
                </div>
              ))}
            </div>
          )}
          <TraceSettings
            settings={settings}
            onChange={(next) => {
              change(next);
              setPaused(false);
              reportError("");
            }}
          />
          {entry?.error ? (
            <div className={styles.error} role="alert">
              {entry.error}{" "}
              <button onClick={() => retryFile(file)}>Retry</button>
            </div>
          ) : (
            <TracePreview
              key={index + "-" + file.name}
              file={file}
              blob={current?.blob}
              status={
                result
                  ? ""
                  : paused
                    ? "Paused"
                    : entry?.draft
                      ? "Draft · Finishing SVG…"
                      : "Tracing…"
              }
            />
          )}
        </>
      )}
      <div className={styles.footer}>
        {result && (
          <span data-trace-stats="">
            {result.width} × {result.height} · {result.colors}{" "}
            {result.colors === 1 ? "color" : "colors"} · {result.paths}{" "}
            {result.paths === 1 ? "path" : "paths"} ·{" "}
            {formatSize(result.blob.size)}
          </span>
        )}
        <span>
          Powered by{" "}
          {file
            ? settings.mode === "color"
              ? "VTracer"
              : "Potrace"
            : "VTracer & Potrace"}
        </span>
      </div>
    </div>
  );
}
