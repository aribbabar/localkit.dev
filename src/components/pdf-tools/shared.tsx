import { CheckIcon } from "@phosphor-icons/react/dist/ssr/Check";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import { FileIcon } from "@phosphor-icons/react/dist/ssr/File";
import { UploadSimpleIcon } from "@phosphor-icons/react/dist/ssr/UploadSimple";
import { XIcon } from "@phosphor-icons/react/dist/ssr/X";
import styles from "./shared.module.css";
import shared from "../ui/Shared.module.css";
import {
  useState,
  type ChangeEvent,
  type DragEvent,
  type ReactNode,
} from "react";

// ── Utility ──

import { formatSize, downloadBlob } from "../../lib/files";
export { formatSize, downloadBlob };
// ── Drop Zone ──

export function PdfDropZone({
  onFiles,
  multiple = true,
  accept = ".pdf",
  label = "Drop PDF files here",
  hint = "or click to browse",
  children,
}: {
  onFiles: (files: File[]) => void;
  multiple?: boolean;
  accept?: string;
  label?: string;
  hint?: string;
  children?: ReactNode;
}) {
  const [isDragging, setIsDragging] = useState(false);

  function handleDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(true);
  }

  function handleDragLeave() {
    setIsDragging(false);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files) {
      const files = Array.from(e.dataTransfer.files).filter(
        (f) =>
          f.name.toLowerCase().endsWith(".pdf") || f.type === "application/pdf",
      );
      if (files.length) onFiles(files);
    }
  }

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files) {
      onFiles(Array.from(e.target.files));
      e.target.value = "";
    }
  }

  return (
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
        multiple={multiple}
        accept={accept}
        className={shared.fileInput}
        onChange={handleChange}
      />

      <div className={styles.uploadBadge}>
        <UploadSimpleIcon aria-hidden="true" className={styles.uploadIcon} />
      </div>

      <p className={shared.heading}>
        {label} <span className={styles.accent}>{hint}</span>
      </p>
      {children}
    </div>
  );
}

// ── File list ──

export function FileList({
  files,
  onRemove,
  onClear,
  onReorder,
}: {
  files: File[];
  onRemove: (index: number) => void;
  onClear: () => void;
  onReorder?: (from: number, to: number) => void;
}) {
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  return (
    <div className={shared.panel}>
      <div className={shared.sectionHeader}>
        <h3 className={shared.heading}>
          Selected Files <span className={shared.muted}>({files.length})</span>
        </h3>
        <button type="button" onClick={onClear} className={shared.clearButton}>
          Clear all
        </button>
      </div>

      <div className={shared.fileList}>
        {files.map((file, index) => (
          <div
            key={`${file.name}-${file.size}-${index}`}
            className={`${shared.fileRow} ${
              onReorder ? styles.draggable : ""
            } ${dragIdx === index ? styles.faded : ""}`}
            draggable={!!onReorder}
            onDragStart={() => setDragIdx(index)}
            onDragOver={(e) => {
              e.preventDefault();
              if (onReorder && dragIdx !== null && dragIdx !== index) {
                onReorder(dragIdx, index);
                setDragIdx(index);
              }
            }}
            onDragEnd={() => setDragIdx(null)}
          >
            <div className={styles.fileBadge}>
              <FileIcon aria-hidden="true" className={shared.errorIcon} />
            </div>
            <div className={shared.fileDetails}>
              <p className={shared.fileName}>{file.name}</p>
              <p className={shared.microcopy}>{formatSize(file.size)}</p>
            </div>
            <button
              type="button"
              onClick={() => onRemove(index)}
              className={shared.removeButton}
              aria-label={`Remove ${file.name}`}
            >
              <XIcon aria-hidden="true" className={shared.icon} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Progress bar ──

export function ProgressBar({
  done,
  total,
  label = "Processing...",
}: {
  done: number;
  total: number;
  label?: string;
}) {
  return (
    <div className={shared.panel}>
      <div className={shared.progressHeader}>
        <span className={shared.label}>{label}</span>
        <span className={shared.fileSize}>
          {done}/{total}
        </span>
      </div>
      <div className={shared.progressTrack}>
        <div
          className={styles.progress}
          style={{
            width: `${total ? Math.round((done / total) * 100) : 0}%`,
          }}
        />
      </div>
    </div>
  );
}

// ── Results list ──

export function ResultsList({
  files,
  onDownload,
  onDownloadAll,
  isZipping = false,
}: {
  files: { name: string; blob: Blob }[];
  onDownload: (index: number) => void;
  onDownloadAll: () => void;
  isZipping?: boolean;
}) {
  return (
    <div className={shared.panel}>
      <div className={shared.sectionHeader}>
        <h3 className={shared.successTitle}>Complete</h3>
        <button
          type="button"
          onClick={onDownloadAll}
          disabled={isZipping}
          className={shared.secondaryButton}
        >
          <DownloadSimpleIcon
            aria-hidden="true"
            className={shared.actionIcon}
          />
          {isZipping
            ? "Zipping..."
            : files.length === 1
              ? "Download"
              : "Download ZIP"}
        </button>
      </div>

      <div className={shared.fileList}>
        {files.map((file, index) => (
          <div key={`${file.name}-${index}`} className={shared.resultRow}>
            <div className={shared.resultBadge}>
              <CheckIcon aria-hidden="true" className={shared.successIcon} />
            </div>
            <div className={shared.fileDetails}>
              <p className={shared.fileName}>{file.name}</p>
              <p className={shared.microcopy}>{formatSize(file.blob.size)}</p>
            </div>
            <button
              type="button"
              onClick={() => onDownload(index)}
              className={shared.downloadButton}
            >
              Save
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Action button ──

export function ActionButton({
  onClick,
  disabled,
  loading,
  label,
  loadingLabel,
}: {
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
  label: string;
  loadingLabel?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      className={styles.process}
    >
      {loading ? (loadingLabel ?? "Processing...") : label}
    </button>
  );
}
