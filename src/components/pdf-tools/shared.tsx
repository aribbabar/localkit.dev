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
              <svg
                className={shared.errorIcon}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="1.5"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z"
                />
              </svg>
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
            : files.length === 1
              ? "Download"
              : "Download ZIP"}
        </button>
      </div>

      <div className={shared.fileList}>
        {files.map((file, index) => (
          <div key={`${file.name}-${index}`} className={shared.resultRow}>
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
