import shared from "../../ui/Shared.module.css";
import styles from "./PdfToText.module.css";
import CancelProcessing from "../../CancelProcessing";
import { usePdfFile } from "../usePdfFile";
import { useToolError } from "../../../hooks/useToolError";
import { useState } from "react";
import { PdfDropZone, ActionButton, downloadBlob, formatSize } from "../shared";

import * as lib from "../../../workers/pdf";

type OutputMode = "text" | "html";

export default function PdfToText() {
  const { reportError, errorNotice } = useToolError();

  const { file, pageCount, loadFile, clearFile } = usePdfFile(reportError);
  const [outputMode, setOutputMode] = useState<OutputMode>("text");
  const [pageRange, setPageRange] = useState("");
  const [extractedText, setExtractedText] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [copied, setCopied] = useState(false);

  async function handleFile(files: File[]) {
    if (!files.length) return;
    const f = files[0];

    setExtractedText(null);

    await loadFile(f);
  }
  function clearAll() {
    clearFile();
    setExtractedText(null);
  }

  async function extract() {
    if (!file || !pageCount || isProcessing) return;

    reportError("");
    setIsProcessing(true);
    setExtractedText(null);

    try {
      let indices: number[] | undefined;

      if (pageRange.trim()) {
        indices = lib.parsePageRange(pageRange, pageCount);
        if (!indices.length) {
          reportError("No valid pages in the specified range.");
          setIsProcessing(false);
          return;
        }
      }

      const result =
        outputMode === "html"
          ? await lib.pdfToHtml(file, indices)
          : await lib.pdfToText(file, indices);

      setExtractedText(result);
    } catch (err: any) {
      if (err?.name !== "AbortError")
        reportError(`Extraction error: ${err?.message ?? String(err)}`);
    } finally {
      setIsProcessing(false);
    }
  }

  async function copyToClipboard() {
    if (!extractedText) return;
    try {
      await navigator.clipboard.writeText(extractedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
    }
  }

  function downloadText() {
    if (!extractedText || !file) return;
    const ext = outputMode === "html" ? "html" : "txt";
    const mime =
      outputMode === "html"
        ? "text/html;charset=utf-8"
        : "text/plain;charset=utf-8";
    const baseName = file.name.replace(/\.pdf$/i, "");
    const blob = new Blob([extractedText], { type: mime });
    downloadBlob(blob, `${baseName}.${ext}`);
  }

  return (
    <div className={shared.sections}>
      {errorNotice}
      {isProcessing && <CancelProcessing cancel={lib.cancel} />}

      {!file ? (
        <PdfDropZone
          onFiles={handleFile}
          multiple={false}
          label="Drop a PDF file here"
          hint="or click to browse"
        >
          <p className={shared.fileHint}>Extract text or HTML from PDF pages</p>
        </PdfDropZone>
      ) : (
        <>
          {/* File info */}
          <div className={shared.panel}>
            <div className={shared.splitRow}>
              <div>
                <p className={shared.title}>{file.name}</p>
                <p className={shared.caption}>
                  {formatSize(file.size)} &middot; {pageCount} page
                  {pageCount !== 1 ? "s" : ""}
                </p>
              </div>
              <button
                type="button"
                disabled={isProcessing}
                onClick={clearAll}
                className={shared.clearButton}
              >
                Change file
              </button>
            </div>
          </div>

          {/* Settings */}
          <div className={shared.panel}>
            <h3 className={shared.sectionTitle}>Extraction Settings</h3>

            <div className={shared.stack}>
              <div>
                <label htmlFor="output-mode" className={shared.fieldLabel}>
                  Output Format
                </label>
                <select
                  id="output-mode"
                  value={outputMode}
                  onChange={(e) => setOutputMode(e.target.value as OutputMode)}
                  className={shared.select}
                >
                  <option value="text">Plain Text</option>
                  <option value="html">HTML</option>
                </select>
              </div>

              <div>
                <label htmlFor="text-page-range" className={shared.fieldLabel}>
                  Page Range <span className={shared.muted}>(optional)</span>
                </label>
                <input
                  type="text"
                  id="text-page-range"
                  placeholder={`e.g. 1-3, 5  (all ${pageCount} pages if empty)`}
                  value={pageRange}
                  onChange={(e) => setPageRange(e.target.value)}
                  className={shared.input}
                />
              </div>
            </div>

            {!extractedText && (
              <ActionButton
                onClick={extract}
                loading={isProcessing || !pageCount}
                label="Extract Text"
                loadingLabel={pageCount ? "Extracting..." : "Reading PDF…"}
              />
            )}
          </div>
        </>
      )}

      {extractedText !== null && (
        <div className={shared.panel}>
          <div className={shared.panelHeader}>
            <h3 className={shared.successTitle}>Extracted Content</h3>
            <div className={shared.actions}>
              <button
                type="button"
                onClick={copyToClipboard}
                className={styles.copy}
              >
                {copied ? "Copied!" : "Copy"}
              </button>
              <button
                type="button"
                onClick={downloadText}
                className={styles.download}
              >
                Download .{outputMode === "html" ? "html" : "txt"}
              </button>
            </div>
          </div>

          <pre className={styles.output}>
            {extractedText || "(No text content found)"}
          </pre>
        </div>
      )}
    </div>
  );
}
