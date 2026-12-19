import { CaretDownIcon } from "@phosphor-icons/react/dist/ssr/CaretDown";
import { CheckIcon } from "@phosphor-icons/react/dist/ssr/Check";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import { EraserIcon } from "@phosphor-icons/react/dist/ssr/Eraser";
import { FileTextIcon } from "@phosphor-icons/react/dist/ssr/FileText";
import { ImageIcon } from "@phosphor-icons/react/dist/ssr/Image";
import { MagnifyingGlassIcon } from "@phosphor-icons/react/dist/ssr/MagnifyingGlass";
import { MapPinIcon } from "@phosphor-icons/react/dist/ssr/MapPin";
import { PencilSimpleIcon } from "@phosphor-icons/react/dist/ssr/PencilSimple";
import { UploadSimpleIcon } from "@phosphor-icons/react/dist/ssr/UploadSimple";
import { WarningCircleIcon } from "@phosphor-icons/react/dist/ssr/WarningCircle";
import { XIcon } from "@phosphor-icons/react/dist/ssr/X";
import shared from "../ui/Shared.module.css";
import styles from "./ImageMetadataTool.module.css";
import { isComposing } from "../../lib/keyboard";
import { useFileDrop } from "../../hooks/useFileDrop";
import { useMetadataFiles, getMetadataLib } from "./useMetadataFiles";
import CategoryIcon from "./CategoryIcon";
import { formatSize, downloadBlob, downloadZip } from "../../lib/files";
import { useToolError } from "../../hooks/useToolError";
import { useEffect, useRef, useState } from "react";
import type {
  MetadataCategory,
  MetadataField,
  StrippedImage,
} from "../../lib/image-metadata";

const ACCEPTED_INPUTS = "image/*,.heic,.heif,.tiff,.tif,.bmp,.webp,.avif";

function isAcceptedImage(file: File) {
  return (
    file.type.startsWith("image/") ||
    /\.(heic|heif|tiff?|bmp|webp|avif)$/i.test(file.name)
  );
}

export default function ImageMetadataTool() {
  const { reportError, errorNotice } = useToolError();

  const { files, append, remove, clear } = useMetadataFiles();
  const [selectedIndex, setSelectedIndex] = useState(0);

  const [isStripping, setIsStripping] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [strippedFiles, setStrippedFiles] = useState<StrippedImage[]>([]);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [editedFields, setEditedFields] = useState<Record<string, string>>({});
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(
    new Set(),
  );
  const [searchQuery, setSearchQuery] = useState("");
  const editInputRef = useRef<HTMLInputElement>(null);

  const hasFiles = files.length > 0;
  const selected = hasFiles ? files[selectedIndex] : null;
  const metadata = selected?.metadata;

  // Auto-expand all categories when metadata loads
  useEffect(() => {
    if (metadata) {
      setExpandedCategories(new Set(metadata.categories.map((c) => c.label)));
    }
  }, [metadata]);

  // Focus edit input when editing starts
  useEffect(() => {
    if (editingKey && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingKey]);

  function addFiles(newFiles: File[]) {
    const accepted = newFiles.filter(isAcceptedImage);
    if (!accepted.length) return;

    append(accepted);
    setStrippedFiles([]);
    setEditedFields({});
    setEditingKey(null);

    // Select first new file if nothing selected
    if (!hasFiles) setSelectedIndex(0);
  }

  const {
    isDragging,
    handleFileInputChange,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  } = useFileDrop(addFiles, isStripping);

  function removeFile(index: number) {
    remove(index);
    setSelectedIndex((prev) => {
      if (prev >= index && prev > 0) return prev - 1;
      return prev;
    });
    setStrippedFiles([]);
    setEditedFields({});
  }

  function clearFiles() {
    clear();
    setSelectedIndex(0);
    setStrippedFiles([]);
    setProgress({ done: 0, total: 0 });
    setEditedFields({});
    setEditingKey(null);
  }

  function toggleCategory(label: string) {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  }

  function startEditing(field: MetadataField) {
    setEditingKey(field.key);
    if (!(field.key in editedFields)) {
      setEditedFields((prev) => ({ ...prev, [field.key]: field.value }));
    }
  }

  function saveEdit() {
    setEditingKey(null);
    // The edited value is already in editedFields
  }

  function cancelEdit() {
    if (editingKey) {
      setEditedFields((prev) => {
        const next = { ...prev };
        delete next[editingKey];
        return next;
      });
      setEditingKey(null);
    }
  }

  function getFieldValue(field: MetadataField): string {
    return field.key in editedFields ? editedFields[field.key] : field.value;
  }

  function isFieldEdited(field: MetadataField): boolean {
    return field.key in editedFields && editedFields[field.key] !== field.value;
  }

  async function stripAllMetadata() {
    if (!files.length || isStripping) return;

    setIsStripping(true);
    setStrippedFiles([]);
    setProgress({ done: 0, total: files.length });

    try {
      const lib = await getMetadataLib();
      const results = await lib.stripMetadataBatch(
        files.map((f) => f.file),
        (done, total) => setProgress({ done, total }),
      );
      setStrippedFiles(results);
    } catch (err: any) {
      reportError(`Error stripping metadata: ${err?.message ?? String(err)}`);
    } finally {
      setIsStripping(false);
    }
  }

  async function stripSingleFile(index: number) {
    const entry = files[index];
    if (!entry) return;

    try {
      const lib = await getMetadataLib();
      const result = await lib.stripMetadata(entry.file);
      downloadBlob(result.blob, result.name);
    } catch (err: any) {
      reportError(`Error: ${err?.message ?? String(err)}`);
    }
  }

  function downloadStrippedFile(file: StrippedImage) {
    downloadBlob(file.blob, file.name);
  }

  async function downloadAllStripped() {
    if (!strippedFiles.length || isZipping) return;

    if (strippedFiles.length === 1) {
      downloadStrippedFile(strippedFiles[0]);
      return;
    }

    setIsZipping(true);
    try {
      await downloadZip(strippedFiles, "localkit-clean-images.zip");
    } catch (err: any) {
      reportError(`Zip error: ${err?.message ?? String(err)}`);
    } finally {
      setIsZipping(false);
    }
  }

  function exportMetadataJson() {
    if (!metadata) return;
    const data = JSON.stringify(metadata.raw, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    downloadBlob(
      blob,
      `${metadata.fileName.replace(/\.[^.]+$/, "")}_metadata.json`,
    );
  }

  // Filter categories/fields based on search
  function getFilteredCategories(): MetadataCategory[] {
    if (!metadata) return [];
    if (!searchQuery.trim()) return metadata.categories;

    const q = searchQuery.toLowerCase();
    return metadata.categories
      .map((cat) => ({
        ...cat,
        fields: cat.fields.filter(
          (f) =>
            f.label.toLowerCase().includes(q) ||
            f.key.toLowerCase().includes(q) ||
            getFieldValue(f).toLowerCase().includes(q),
        ),
      }))
      .filter((cat) => cat.fields.length > 0);
  }

  const totalFields =
    metadata?.categories.reduce((sum, c) => sum + c.fields.length, 0) ?? 0;
  const hasGps = metadata?.categories.some((c) => c.icon === "gps") ?? false;
  const filteredCategories = getFilteredCategories();

  return (
    <div className={shared.sections}>
      {errorNotice}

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
          <UploadSimpleIcon aria-hidden="true" className={shared.uploadIcon} />
        </div>
        <p className={shared.heading}>
          Drop images here or <span className={shared.highlight}>browse</span>
        </p>
        <p className={shared.fileHint}>
          JPEG, PNG, TIFF, HEIC, WebP, AVIF and more
        </p>
        <p className={shared.hint}>
          Multiple files supported for batch processing
        </p>
      </div>

      {hasFiles && (
        <div className={styles.layout}>
          {/* Left sidebar: file list */}
          <div className={shared.stack}>
            <div className={styles.files}>
              <div className={shared.panelHeader}>
                <h3 className={shared.heading}>
                  Images <span className={shared.muted}>({files.length})</span>
                </h3>
                <button
                  type="button"
                  onClick={clearFiles}
                  className={shared.clearButton}
                >
                  Clear all
                </button>
              </div>
              <div className={styles.fileList}>
                {files.map((entry, index) => (
                  <button
                    key={`${entry.file.name}-${entry.file.size}-${index}`}
                    type="button"
                    onClick={() => {
                      setSelectedIndex(index);
                      setEditedFields({});
                      setEditingKey(null);
                      setSearchQuery("");
                    }}
                    className={`${styles.file} ${
                      index === selectedIndex
                        ? styles.selected
                        : shared.optionIdle
                    }`}
                  >
                    {/* Thumbnail */}
                    <div className={styles.thumbnail}>
                      {entry.metadata?.previewUrl ? (
                        <img
                          src={entry.metadata.previewUrl}
                          alt={`Thumbnail of ${entry.file.name}`}
                          className={styles.image}
                        />
                      ) : (
                        <div className={styles.placeholder}>
                          <ImageIcon
                            aria-hidden="true"
                            className={styles.fileIcon}
                          />
                        </div>
                      )}
                    </div>
                    <div className={shared.fileDetails}>
                      <p className={shared.fileName}>{entry.file.name}</p>
                      <p className={shared.microcopy}>
                        {formatSize(entry.file.size)}
                        {entry.loading && " (reading metadata...)"}
                        {entry.error && " (error)"}
                        {entry.metadata &&
                          ` · ${entry.metadata.categories.reduce((s, c) => s + c.fields.length, 0)} fields`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeFile(index);
                      }}
                      className={shared.removeButton}
                      aria-label={`Remove ${entry.file.name}`}
                    >
                      <XIcon aria-hidden="true" className={shared.actionIcon} />
                    </button>
                  </button>
                ))}
              </div>
            </div>

            {/* Bulk actions */}
            <div className={styles.files}>
              <h3 className={shared.panelTitle}>Bulk Actions</h3>
              <div className={shared.stackSmall}>
                <button
                  type="button"
                  onClick={stripAllMetadata}
                  disabled={isStripping}
                  className={styles.addButton}
                >
                  <EraserIcon
                    aria-hidden="true"
                    className={shared.actionIcon}
                  />
                  {isStripping ? "Stripping..." : "Strip All Metadata"}
                </button>
              </div>
            </div>

            {/* Progress */}
            {isStripping && (
              <div className={styles.files}>
                <div className={shared.progressHeader}>
                  <span className={shared.label}>Stripping metadata...</span>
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

            {/* Stripped results */}
            {strippedFiles.length > 0 && (
              <div className={styles.queue}>
                <div className={shared.panelHeader}>
                  <h3 className={shared.successTitle}>Clean Images Ready</h3>
                  <button
                    type="button"
                    onClick={downloadAllStripped}
                    disabled={isZipping}
                    className={shared.secondaryButton}
                  >
                    <DownloadSimpleIcon
                      aria-hidden="true"
                      className={shared.actionIcon}
                    />
                    {isZipping
                      ? "Zipping..."
                      : strippedFiles.length === 1
                        ? "Download"
                        : "Download ZIP"}
                  </button>
                </div>
                <div className={styles.queueList}>
                  {strippedFiles.map((file, i) => (
                    <div key={`${file.name}-${i}`} className={styles.queueItem}>
                      <CheckIcon
                        aria-hidden="true"
                        className={styles.queueIcon}
                      />
                      <span className={styles.queueName}>{file.name}</span>
                      <button
                        type="button"
                        onClick={() => downloadStrippedFile(file)}
                        className={styles.remove}
                      >
                        Save
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right panel: metadata viewer */}
          <div className={shared.stack}>
            {selected?.loading && (
              <div className={styles.loading}>
                <div className={styles.loadingLabel}>
                  <div className={styles.spinner} />
                  <p className={shared.helper}>Parsing metadata...</p>
                </div>
              </div>
            )}

            {selected?.error && (
              <div className={styles.error}>
                <WarningCircleIcon
                  aria-hidden="true"
                  className={styles.errorIcon}
                />
                <p className={styles.message}>{selected.error}</p>
              </div>
            )}

            {metadata && (
              <>
                {/* File summary header */}
                <div className={shared.panel}>
                  <div className={styles.summary}>
                    {/* Preview */}
                    <div className={styles.preview}>
                      <img
                        src={metadata.previewUrl}
                        alt={`Preview of ${metadata.fileName}`}
                        className={styles.image}
                      />
                    </div>
                    <div className={shared.fileDetails}>
                      <h3 className={styles.title}>{metadata.fileName}</h3>
                      <div className={styles.tags}>
                        <span className={styles.tag}>
                          {formatSize(metadata.fileSize)}
                        </span>
                        <span className={styles.tag}>
                          {metadata.fileType || "unknown"}
                        </span>
                        <span className={styles.editedTag}>
                          {totalFields} metadata fields
                        </span>
                        {hasGps && (
                          <span className={styles.statusTag}>
                            <MapPinIcon
                              aria-hidden="true"
                              className={styles.statusIcon}
                            />
                            Contains GPS data
                          </span>
                        )}
                      </div>
                      <div className={styles.actions}>
                        <button
                          type="button"
                          onClick={() => stripSingleFile(selectedIndex)}
                          className={styles.action}
                        >
                          <EraserIcon
                            aria-hidden="true"
                            className={shared.smallIcon}
                          />
                          Strip & Download
                        </button>
                        <button
                          type="button"
                          onClick={exportMetadataJson}
                          className={styles.primaryAction}
                        >
                          <DownloadSimpleIcon
                            aria-hidden="true"
                            className={shared.smallIcon}
                          />
                          Export JSON
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Search bar */}
                {totalFields > 5 && (
                  <div className={styles.search}>
                    <MagnifyingGlassIcon
                      aria-hidden="true"
                      className={styles.searchIcon}
                    />
                    <input
                      type="text"
                      placeholder="Search metadata fields..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className={styles.input}
                    />
                  </div>
                )}

                {/* No metadata message */}
                {totalFields === 0 && (
                  <div className={styles.empty}>
                    <FileTextIcon
                      aria-hidden="true"
                      className={styles.emptyIcon}
                    />
                    <p className={shared.helper}>
                      No metadata found in this image
                    </p>
                    <p className={shared.hint}>
                      The image may have already been stripped of metadata
                    </p>
                  </div>
                )}

                {/* Metadata categories */}
                {filteredCategories.map((category) => (
                  <div key={category.label} className={shared.card}>
                    <button
                      type="button"
                      onClick={() => toggleCategory(category.label)}
                      className={styles.category}
                    >
                      <div className={styles.badge}>
                        <CategoryIcon icon={category.icon} />
                      </div>
                      <span className={styles.categoryName}>
                        {category.label}
                      </span>
                      <span className={styles.count}>
                        {category.fields.length}
                      </span>
                      <CaretDownIcon
                        aria-hidden="true"
                        className={`${styles.chevron} ${expandedCategories.has(category.label) ? shared.expanded : ""}`}
                      />
                    </button>

                    {expandedCategories.has(category.label) && (
                      <div className={styles.fields}>
                        {category.fields.map((field) => (
                          <div key={field.key} className={styles.field}>
                            <span className={styles.name}>{field.label}</span>
                            <div className={shared.fileDetails}>
                              {editingKey === field.key ? (
                                <div className={shared.inline}>
                                  <input
                                    ref={editInputRef}
                                    type="text"
                                    value={
                                      editedFields[field.key] ?? field.value
                                    }
                                    onChange={(e) =>
                                      setEditedFields((prev) => ({
                                        ...prev,
                                        [field.key]: e.target.value,
                                      }))
                                    }
                                    onKeyDown={(e) => {
                                      if (isComposing(e.nativeEvent)) return;
                                      if (e.key === "Enter") saveEdit();
                                      if (e.key === "Escape") cancelEdit();
                                    }}
                                    className={styles.editor}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => saveEdit()}
                                    className={styles.save}
                                  >
                                    <CheckIcon
                                      aria-hidden="true"
                                      className={shared.smallIcon}
                                    />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={cancelEdit}
                                    className={styles.cancel}
                                  >
                                    <XIcon
                                      aria-hidden="true"
                                      className={shared.smallIcon}
                                    />
                                  </button>
                                </div>
                              ) : (
                                <div className={styles.valueRow}>
                                  <p
                                    className={`${styles.value} ${isFieldEdited(field) ? shared.highlight : shared.primary}`}
                                  >
                                    {getFieldValue(field)}
                                    {isFieldEdited(field) && (
                                      <span className={styles.edited}>
                                        (edited)
                                      </span>
                                    )}
                                  </p>
                                  {field.editable && (
                                    <button
                                      type="button"
                                      onClick={() => startEditing(field)}
                                      className={styles.edit}
                                      aria-label={`Edit ${field.label}`}
                                    >
                                      <PencilSimpleIcon
                                        aria-hidden="true"
                                        className={shared.smallIcon}
                                      />
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}

                {searchQuery && filteredCategories.length === 0 && (
                  <div className={styles.notice}>
                    <p className={shared.helper}>
                      No fields match "{searchQuery}"
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
