import { useEffect, useRef } from "react";
import { PlusIcon } from "@phosphor-icons/react/dist/ssr/Plus";
import { ScanIcon } from "@phosphor-icons/react/dist/ssr/Scan";
import ReviewWorkspace from "./ReviewWorkspace";
import ImageDropZone from "../ui/ImageDropZone";
import CancelProcessing from "../CancelProcessing";
import { useFileDrop } from "../../hooks/useFileDrop";
import { downloadBlob, downloadZip } from "../../lib/files";
import {
  languages,
  layouts,
  output,
  exportText,
  type Language,
  type Layout,
} from "../../lib/ocr";
import { useOcr } from "./useOcr";

import shared from "../ui/Shared.module.css";
import styles from "./ImageToTextTool.module.css";

export default function ImageToTextTool() {
  const {
    items,
    index,
    select,
    language,
    setLanguage,
    layout,
    setLayout,
    status,
    processing,
    errorNotice,
    report,
    add,
    run,
    update,
    cancel,
    remove,
    clear,
  } = useOcr();
  const busy = !!status;
  const drop = useFileDrop(add, busy);
  const picker = useRef<HTMLInputElement>(null);
  const item = items[index];
  const completed = items.filter((i) => i.result);
  const onePdf =
    items.length > 0 && items.every((i) => i.file === items[0].file);
  const pending = items.length - completed.length;
  useEffect(() => {
    function paste(e: ClipboardEvent) {
      const files = Array.from(e.clipboardData?.files ?? []).filter((f) =>
        f.type.startsWith("image/"),
      );
      if (files.length && !busy) {
        e.preventDefault();
        void add(files);
      }
    }
    document.addEventListener("paste", paste);
    return () => document.removeEventListener("paste", paste);
  }, [add, busy]);
  function extract(all: boolean) {
    if (
      !all &&
      item.edited !== undefined &&
      !confirm("Replace your edits with a new extraction?")
    )
      return;
    void run(all);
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
        type="file"
        hidden
        multiple
        ref={picker}
        accept="image/png,image/jpeg,image/webp,image/bmp,application/pdf"
        onChange={drop.handleFileInputChange}
      />
      {errorNotice}
      {!item && (
        <ImageDropZone
          disabled={busy}
          dragging={drop.isDragging}
          onBrowse={() => picker.current?.click()}
          subject="images or PDFs"
          formats="Paste a screenshot or choose PNG, JPG, WebP, BMP or PDF"
        />
      )}
      <div className={`${shared.toolbar} ${styles.bar}`}>
        <div className={`${shared.options} ${styles.row}`}>
          <label>
            <span className={shared.fieldLabel}>Language</span>
            <select
              className={shared.select}
              disabled={busy}
              value={language}
              onChange={(e) => setLanguage(e.target.value as Language)}
            >
              {Object.entries(languages).map(([key, label]) => (
                <option value={key} key={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className={shared.fieldLabel}>Layout</span>
            <select
              className={shared.select}
              disabled={busy}
              value={layout}
              onChange={(e) => setLayout(e.target.value as Layout)}
            >
              {Object.entries(layouts).map(([key, label]) => (
                <option value={key} key={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        {busy ? (
          <div className={`${shared.options} ${styles.row}`}>
            <span role="status">{status}</span>
            <CancelProcessing cancel={cancel} />
          </div>
        ) : item ? (
          <div className={`${shared.options} ${styles.row}`}>
            <button
              className={shared.inline}
              onClick={() => picker.current?.click()}
            >
              <PlusIcon className={shared.icon} />
              Add files
            </button>
            {items.length === 1 && (
              <button className={shared.label} onClick={remove}>
                Remove
              </button>
            )}
            <button
              className={
                items.length === 1 || !pending
                  ? shared.secondaryButton
                  : shared.inline
              }
              onClick={() => extract(false)}
            >
              <ScanIcon className={shared.icon} />
              {item.result ? "Extract again" : "Extract text"}
            </button>
            {items.length > 1 && pending > 0 && (
              <button
                className={shared.secondaryButton}
                onClick={() => extract(true)}
              >
                <ScanIcon className={shared.icon} />
                Extract remaining ({pending})
              </button>
            )}
          </div>
        ) : (
          <span>
            Text extraction starts automatically. Files stay on this device.
          </span>
        )}
      </div>
      {item && (
        <>
          {item.error && <p role="alert">{item.error}</p>}
          <ReviewWorkspace
            key={index + item.name}
            item={item}
            busy={busy}
            reading={processing === index}
            update={(change) => update(index, change)}
            report={report}
          />
          {items.length > 1 && (
            <div className={styles.strip}>
              <div
                className={styles.pages}
                role="group"
                aria-label="Images and pages"
              >
                {items.map((entry, i) => (
                  <button
                    key={i}
                    data-page={i}
                    aria-pressed={i === index}
                    title={entry.name}
                    onClick={() => select(i)}
                  >
                    <span className={shared.fileName}>
                      {entry.page === undefined
                        ? entry.name
                        : onePdf
                          ? "Page " + (entry.page + 1)
                          : entry.name}
                    </span>
                    <span className={shared.label}>
                      {i === processing
                        ? "Reading…"
                        : entry.error
                          ? "Failed"
                          : entry.changed
                            ? "Changed"
                            : entry.result
                              ? entry.result.confidence + "%"
                              : "Waiting"}
                    </span>
                  </button>
                ))}
              </div>
              <div className={shared.row}>
                <button
                  className={shared.label}
                  disabled={busy}
                  onClick={remove}
                >
                  Remove
                </button>
                {items.length > 1 && (
                  <button
                    className={shared.clearButton}
                    disabled={busy}
                    onClick={clear}
                  >
                    Clear all
                  </button>
                )}
              </div>
            </div>
          )}
          {items.length > 1 && (
            <div className={`${shared.toolbar} ${styles.bar}`}>
              <span className={shared.label}>
                {completed.length} of {items.length} extracted
              </span>
              <div className={`${shared.options} ${styles.row}`}>
                <button
                  className={shared.secondaryButton}
                  disabled={!completed.length}
                  onClick={() =>
                    downloadBlob(
                      new Blob([completed.map(output).join("\n\n")], {
                        type: "text/plain;charset=utf-8",
                      }),
                      "combined.txt",
                    )
                  }
                >
                  Save combined text
                </button>
                <button
                  className={shared.secondaryButton}
                  disabled={!completed.length}
                  onClick={() =>
                    downloadZip(
                      completed.map(exportText),
                      "extracted-text.zip",
                    ).catch(() =>
                      report("Could not create ZIP. Try a smaller batch."),
                    )
                  }
                >
                  Download ZIP
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
