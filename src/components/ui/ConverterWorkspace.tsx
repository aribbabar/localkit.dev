import { ImageIcon } from "@phosphor-icons/react/dist/ssr/Image";
import { PlusIcon } from "@phosphor-icons/react/dist/ssr/Plus";
import { UploadSimpleIcon } from "@phosphor-icons/react/dist/ssr/UploadSimple";
import { VideoCameraIcon } from "@phosphor-icons/react/dist/ssr/VideoCamera";
import { XIcon } from "@phosphor-icons/react/dist/ssr/X";
import { useState, type ReactNode } from "react";
import { useFileDrop } from "../../hooks/useFileDrop";
import { useObjectUrl } from "../../hooks/useObjectUrl";
import { formatSize, formatDecimalSize } from "../../lib/files";
import shared from "./Shared.module.css";
import styles from "./ConverterWorkspace.module.css";

function Thumbnail({ file }: { file: File }) {
  const url = useObjectUrl(file);
  const [failedUrl, setFailedUrl] = useState<string>();
  if (!url || failedUrl === url)
    return <ImageIcon aria-hidden="true" size={20} />;
  return (
    <img
      src={url}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setFailedUrl(url)}
    />
  );
}

interface Props {
  action?: "convert" | "compress";
  kind: "image" | "video";
  files: File[];
  accept: string;
  hint: string;
  disabled: boolean;
  onAdd: (files: File[]) => void;
  onClear: () => void;
  onRemove: (index: number) => void;
  children: ReactNode;
}

export default function ConverterWorkspace({
  action = "convert",
  kind,
  files,
  accept,
  hint,
  disabled,
  onAdd,
  onClear,
  onRemove,
  children,
}: Props) {
  const {
    isDragging,
    handleFileInputChange,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  } = useFileDrop(onAdd, disabled);
  const input = (
    <input
      type="file"
      aria-label={files.length ? "Add files" : `Choose ${kind}s to ${action}`}
      multiple
      accept={accept}
      disabled={disabled}
      className={shared.fileInput}
      onChange={handleFileInputChange}
    />
  );
  return (
    <div
      className={styles.workspace}
      data-kind={kind}
      data-dragging={isDragging}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {!files.length ? (
        <label
          className={`${shared.dropZone} ${shared.dragIdle} ${styles.drop}`}
        >
          {input}
          <span className={`${shared.uploadBadge} ${styles.upload}`}>
            <UploadSimpleIcon aria-hidden="true" size={28} />
          </span>
          <span className={shared.heading}>
            Drop {kind}s here or <span className={styles.accent}>browse</span>
          </span>
          <span className={shared.fileHint}>{hint}</span>
        </label>
      ) : (
        <>
          <section className={shared.panel} aria-label="Selected files">
            <div className={styles.header}>
              <h2 className={shared.heading}>
                Files <span className={shared.muted}>({files.length})</span>
              </h2>
              <button
                type="button"
                disabled={disabled}
                className={shared.clearButton}
                onClick={onClear}
              >
                Clear all
              </button>
              <label className={styles.add}>
                {input}
                <PlusIcon aria-hidden="true" size={15} />
                Add files
              </label>
            </div>
            <div className={`${shared.fileList} ${styles.list}`}>
              {files.map((file, index) => (
                <div
                  key={`${file.name}-${file.size}-${file.lastModified}-${index}`}
                  className={shared.fileRow}
                >
                  <div className={styles.preview}>
                    {kind === "image" ? (
                      <Thumbnail file={file} />
                    ) : (
                      <VideoCameraIcon aria-hidden="true" size={20} />
                    )}
                  </div>
                  <div className={shared.fileDetails}>
                    <p className={shared.fileName} title={file.name}>
                      {file.name}
                    </p>
                    <p className={shared.microcopy}>
                      {action === "compress"
                        ? formatDecimalSize(file.size)
                        : formatSize(file.size)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onRemove(index)}
                    className={`${shared.removeButton} ${styles.remove}`}
                    aria-label={`Remove ${file.name}`}
                  >
                    <XIcon aria-hidden="true" className={shared.icon} />
                  </button>
                </div>
              ))}
            </div>
          </section>
          {children}
        </>
      )}
    </div>
  );
}
