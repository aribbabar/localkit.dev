import { Button } from "../ui/Button";
import { useState, useRef, useEffect } from "react";
import { CheckIcon } from "@phosphor-icons/react/dist/ssr/Check";
import { CopyIcon } from "@phosphor-icons/react/dist/ssr/Copy";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import { MapPinIcon } from "@phosphor-icons/react/dist/ssr/MapPin";
import { PlusIcon } from "@phosphor-icons/react/dist/ssr/Plus";
import { UploadSimpleIcon } from "@phosphor-icons/react/dist/ssr/UploadSimple";
import { XIcon } from "@phosphor-icons/react/dist/ssr/X";
import { useFileDrop } from "../../hooks/useFileDrop";
import { useToolError } from "../../hooks/useToolError";
import {
  downloadBlob,
  downloadZip,
  formatSize,
  type DownloadFile,
} from "../../lib/files";
import type { ImageMetadata } from "../../lib/image-metadata";
import { useMetadataFiles, getMetadataLib } from "./useMetadataFiles";
import shared from "../ui/Shared.module.css";
import styles from "./ImageMetadataTool.module.css";

const categories = [
  "All",
  "Location",
  "Camera",
  "Image",
  "Author",
  "Dates",
  "Software",
  "Other",
];
const accept = "image/*,.heic,.heif,.tiff,.tif,.avif";
export default function ImageMetadataTool() {
  const { files, append, remove, clear } = useMetadataFiles();
  const [index, select] = useState(0);
  const [busy, setBusy] = useState("");
  const [errors, setErrors] = useState<Record<number, string>>({});
  const { reportError, errorNotice } = useToolError();
  const picker = useRef<HTMLInputElement>(null);
  const {
    isDragging,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleFileInputChange,
  } = useFileDrop((batch) => {
    const images = batch.filter(
      (file) =>
        file.type.startsWith("image/") ||
        /\.(jpe?g|png|webp|heic|heif|avif|tiff?|bmp|gif)$/i.test(file.name),
    );
    reportError(
      images.length !== batch.length ? "Only image files can be added." : "",
    );
    if (images.length) {
      select(files.length);
      append(images);
    }
  }, !!busy);
  const selected = files[index];
  const meta = selected?.metadata;
  async function clean(all: boolean) {
    const batch = all ? files.filter((item) => item.metadata) : [selected];
    const results: DownloadFile[] = [];
    const failed = { ...errors };
    reportError("");
    try {
      setBusy("Cleaning…");
      const lib = await getMetadataLib();
      for (const [i, item] of batch.entries()) {
        if (!item.metadata) continue;
        if (all) setBusy("Cleaning " + (i + 1) + " of " + batch.length);
        try {
          results.push(await lib.stripMetadata(item.file, item.metadata));
          delete failed[item.id];
        } catch {
          failed[item.id] = "Could not clean this image.";
        }
      }
      setErrors(failed);
      if (all) {
        if (results.length) {
          setBusy("Creating ZIP…");
          await downloadZip(results, "clean-images.zip");
        }
        if (results.length !== files.length)
          reportError(
            results.length
              ? "ZIP contains " +
                  results.length +
                  " of " +
                  files.length +
                  " images. Failed files were skipped."
              : "No images could be cleaned.",
          );
      } else if (results.length) downloadBlob(results[0].blob, results[0].name);
    } catch {
      reportError("Could not download images. Try a smaller batch.");
    } finally {
      setBusy("");
    }
  }
  return (
    <div
      className={styles.tool}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      data-dragging={isDragging}
    >
      <input
        type="file"
        ref={picker}
        className={shared.hidden}
        multiple
        accept={accept}
        onChange={handleFileInputChange}
      />
      {errorNotice}
      {!selected ? (
        <button
          type="button"
          className={
            shared.dropZone +
            " " +
            (isDragging ? shared.dragActive : shared.dragIdle)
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
            JPEG, PNG, WebP, TIFF, HEIC, AVIF
          </span>
        </button>
      ) : (
        <>
          <div className={styles.bar}>
            <button
              className={styles.button}
              disabled={!!busy}
              onClick={() => picker.current?.click()}
            >
              <PlusIcon />
              Add images
            </button>
            <Button
              variant="clear"
              disabled={!!busy}
              onClick={() => {
                clear();
                select(0);
                setErrors({});
                reportError("");
              }}
            >
              Clear
            </Button>
            {files.length > 1 && (
              <button
                className={styles.button + " " + styles.end}
                disabled={
                  !!busy ||
                  files.some((f) => f.loading) ||
                  !files.some((f) => f.metadata)
                }
                onClick={() => clean(true)}
              >
                <DownloadSimpleIcon />
                Clean all &amp; download ZIP
              </button>
            )}
            {busy && <span role="status">{busy}</span>}
          </div>
          <div className={styles.files}>
            {files.map(({ file, id, metadata, loading, error }, i) => (
              <div className={styles.file} key={id} data-active={index === i}>
                <button
                  className={styles.pick}
                  aria-pressed={i === index}
                  onClick={() => select(i)}
                >
                  {metadata && <img src={metadata.previewUrl} alt="" />}
                  <span className={styles.details}>
                    <strong>{file.name}</strong>
                    <span>
                      {formatSize(file.size)} {loading && " · Reading…"}
                      {metadata?.hasGPS && (
                        <span className={styles.gps}>
                          <MapPinIcon />
                          GPS
                        </span>
                      )}
                    </span>
                    {(error || errors[id]) && (
                      <span role="alert" className={styles.error}>
                        {error || errors[id]}
                      </span>
                    )}
                  </span>
                </button>
                <button
                  className={styles.icon}
                  aria-label={"Remove " + file.name}
                  disabled={!!busy}
                  onClick={() => {
                    remove(i);
                    select(
                      Math.max(
                        0,
                        i < index || index === files.length - 1
                          ? index - 1
                          : index,
                      ),
                    );
                    reportError("");
                  }}
                >
                  <XIcon />
                </button>
              </div>
            ))}
          </div>
          {meta && (
            <>
              <div className={styles.bar}>
                {files.length > 1 && (
                  <strong className={styles.name}>{selected.file.name}</strong>
                )}
                {meta.reencode && (
                  <span>
                    {meta.format === "jpeg" ? "Re-encoded JPEG" : "PNG export"}
                  </span>
                )}
                {!meta.inspectionUnavailable && (
                  <button
                    className={styles.button + " " + styles.end}
                    onClick={() =>
                      downloadBlob(
                        new Blob([JSON.stringify(meta.raw, null, 2)], {
                          type: "application/json",
                        }),
                        selected.file.name.replace(/\.[^.]+$/, "") +
                          "_metadata.json",
                      )
                    }
                  >
                    Export original JSON
                  </button>
                )}
                <button
                  disabled={!!busy}
                  className={styles.button + " " + styles.primary}
                  onClick={() => clean(false)}
                >
                  <DownloadSimpleIcon />
                  Remove metadata
                </button>
              </div>
              <Inspector key={selected.id} meta={meta} />
            </>
          )}
        </>
      )}
      <div className={styles.credit}>
        Powered by {meta?.format === "webp" ? "ExifReader" : "exifr"}
      </div>
    </div>
  );
}

function Inspector({ meta }: { meta: ImageMetadata }) {
  const [filter, setFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState("");
  const { errorNotice, reportError } = useToolError();
  useEffect(() => {
    if (copied) {
      const timer = setTimeout(() => setCopied(""), 1500);
      return () => clearTimeout(timer);
    }
  }, [copied]);
  const fields = meta.fields.filter(
    (f) =>
      (filter === "All" || filter === f.category) &&
      [f.key, f.label, f.value].some((t) =>
        t.toLowerCase().includes(query.trim().toLowerCase()),
      ),
  );
  if (!meta.fields.length)
    return (
      <p className={shared.panel}>
        {meta.inspectionUnavailable
          ? "Metadata inspection unavailable for this format."
          : "No readable metadata found."}
      </p>
    );
  return (
    <>
      {meta.summary.length > 0 && (
        <dl className={styles.summary}>
          {meta.summary.map(({ label, value, sensitive }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd data-sensitive={sensitive}>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {errorNotice}
      <div className={styles.bar}>
        {categories
          .filter(
            (c) => c === "All" || meta.fields.some((f) => f.category === c),
          )
          .map((c) => (
            <button
              key={c}
              className={styles.filter}
              aria-pressed={filter === c}
              onClick={() => setFilter(c)}
            >
              {c}
            </button>
          ))}
        <input
          type="search"
          className={shared.input + " " + styles.search}
          placeholder="Search metadata"
          aria-label="Search metadata"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {fields.length ? (
        <table className={styles.table} aria-label="Image metadata">
          <tbody>
            {fields.map((f) => (
              <tr key={f.key}>
                <th scope="row" title={f.key}>
                  {f.label}
                </th>
                <td>{f.value}</td>
                <td>
                  <button
                    className={styles.icon}
                    aria-label={
                      (copied === f.key ? "Copied " : "Copy ") + f.label
                    }
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(f.value);
                        setCopied(f.key);
                        reportError("");
                      } catch {
                        reportError("Could not copy this value.");
                      }
                    }}
                  >
                    {copied === f.key ? <CheckIcon /> : <CopyIcon />}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p>No matching fields.</p>
      )}
    </>
  );
}
