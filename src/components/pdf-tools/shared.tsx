import { CheckIcon } from "@phosphor-icons/react/dist/ssr/Check";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import { FileIcon } from "@phosphor-icons/react/dist/ssr/File";
import { UploadSimpleIcon } from "@phosphor-icons/react/dist/ssr/UploadSimple";
import { XIcon } from "@phosphor-icons/react/dist/ssr/X";
import styles from "./shared.module.css";
import shared from "../ui/Shared.module.css";
import { useState } from "react";
import { ArrowUpIcon } from "@phosphor-icons/react/dist/ssr/ArrowUp";
import { ArrowDownIcon } from "@phosphor-icons/react/dist/ssr/ArrowDown";
import { PlusIcon } from "@phosphor-icons/react/dist/ssr/Plus";
import { useFileDrop } from "../../hooks/useFileDrop";
import { formatSize, downloadBlob } from "../../lib/files";
export { formatSize, downloadBlob };

export interface PdfDocumentProps {
  file: File;
  pageCount: number;
}

function pdfFiles(files: File[]) {
  return files.filter(
    (file) =>
      file.name.toLowerCase().endsWith(".pdf") ||
      file.type === "application/pdf",
  );
}

export function PdfDropZone({
  onFiles,
  multiple = true,
}: {
  onFiles: (files: File[]) => void;
  multiple?: boolean;
}) {
  const {
    isDragging,
    handleFileInputChange,
    handleDrop,
    handleDragLeave,
    handleDragOver,
  } = useFileDrop((files) => {
    const accepted = pdfFiles(files);
    if (accepted.length) onFiles(multiple ? accepted : accepted.slice(0, 1));
  });
  return (
    <label
      className={`${shared.dropZone} ${styles.drop} ${isDragging ? styles.dragging : shared.dragIdle}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <input
        type="file"
        aria-label={multiple ? "Choose PDFs" : "Choose a PDF"}
        multiple={multiple}
        accept=".pdf"
        className={shared.fileInput}
        onChange={handleFileInputChange}
      />
      <span className={styles.uploadBadge}>
        <UploadSimpleIcon aria-hidden="true" className={styles.uploadIcon} />
      </span>
      <span className={shared.heading}>
        {multiple ? "Drop PDFs here" : "Drop a PDF here"} or{" "}
        <span className={styles.accent}>browse</span>
      </span>
      {multiple && (
        <span className={shared.fileHint}>
          Choose at least two PDFs to merge
        </span>
      )}
    </label>
  );
}

export function FileList({
  files,
  onRemove,
  onClear,
  onAdd,
  disabled,
  onReorder,
}: {
  files: File[];
  onRemove: (index: number) => void;
  onClear: () => void;
  onAdd: (files: File[]) => void;
  disabled: boolean;
  onReorder: (from: number, to: number) => void;
}) {
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [target, setTarget] = useState<number | null>(null);
  const {
    isDragging,
    handleFileInputChange,
    handleDrop,
    handleDragLeave,
    handleDragOver,
  } = useFileDrop((files) => {
    const accepted = pdfFiles(files);
    if (accepted.length) onAdd(accepted);
  }, disabled);
  function endDrag() {
    setDragIdx(null);
    setTarget(null);
  }
  return (
    <section
      className={shared.panel}
      data-dropping={isDragging}
      aria-label="Merge order"
      onDragOver={(e) => {
        if (dragIdx === null) handleDragOver(e);
      }}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className={styles.header}>
        <h2 className={shared.heading}>
          Files <span className={shared.muted}>({files.length})</span>
        </h2>
        <button
          type="button"
          disabled={disabled}
          onClick={onClear}
          className={shared.clearButton}
        >
          Clear all
        </button>
        <label className={styles.add}>
          <input
            type="file"
            multiple
            disabled={disabled}
            aria-label="Add PDFs"
            accept=".pdf"
            onChange={handleFileInputChange}
            className={shared.fileInput}
          />
          <PlusIcon aria-hidden="true" size={16} />
          Add PDFs
        </label>
      </div>
      <ol className={styles.files}>
        {files.map((file, index) => (
          <li
            key={`${file.name}-${file.lastModified}-${index}`}
            className={`${shared.fileRow} ${styles.file}`}
            draggable={!disabled}
            data-target={target === index}
            onDragStart={(e) => {
              e.dataTransfer.setData("text/plain", String(index));
              setDragIdx(index);
            }}
            onDragOver={(e) => {
              if (dragIdx !== null) {
                e.preventDefault();
                setTarget(index);
              }
            }}
            onDrop={(e) => {
              if (dragIdx === null) return;
              e.preventDefault();
              e.stopPropagation();
              if (!disabled && dragIdx !== index) onReorder(dragIdx, index);
              endDrag();
            }}
            onDragEnd={endDrag}
          >
            <span className={styles.position}>{index + 1}</span>
            <FileIcon aria-hidden="true" className={styles.fileIcon} />
            <div className={shared.fileDetails}>
              <p className={shared.fileName} title={file.name}>
                {file.name}
              </p>
              <p className={shared.microcopy}>{formatSize(file.size)}</p>
            </div>
            <button
              type="button"
              disabled={disabled || index === 0}
              aria-label={`Move ${file.name} up`}
              onClick={() => onReorder(index, index - 1)}
            >
              <ArrowUpIcon size={16} />
            </button>
            <button
              type="button"
              disabled={disabled || index === files.length - 1}
              aria-label={`Move ${file.name} down`}
              onClick={() => onReorder(index, index + 1)}
            >
              <ArrowDownIcon size={16} />
            </button>
            <button
              type="button"
              disabled={disabled}
              aria-label={`Remove ${file.name}`}
              onClick={() => onRemove(index)}
            >
              <XIcon size={16} />
            </button>
          </li>
        ))}
      </ol>
      {files.length === 1 && (
        <p className={shared.fileHint}>Add another PDF to merge</p>
      )}
    </section>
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
  onDownloadAll?: () => void;
  isZipping?: boolean;
}) {
  return (
    <div className={shared.panel}>
      <div className={shared.sectionHeader}>
        <h3 className={shared.successTitle}>Complete</h3>
        {files.length > 1 && onDownloadAll && (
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
            {isZipping ? "Zipping..." : "Download ZIP"}
          </button>
        )}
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
