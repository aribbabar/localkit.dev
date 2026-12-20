import { FormField } from "../../ui/FormField";
import { errorMessage, isAbortError } from "../../../lib/errors";
import type { PdfDocumentProps } from "../shared";
import shared from "../../ui/Shared.module.css";
import styles from "./PdfToText.module.css";
import CancelProcessing from "../../CancelProcessing";
import { useToolError } from "../../../hooks/useToolError";
import { useState } from "react";
import { ActionButton, downloadBlob } from "../shared";

import * as lib from "../../../workers/pdf";

type OutputMode = "text" | "html";

export default function PdfToText({ file, pageCount }: PdfDocumentProps) {
  const { reportError, errorNotice } = useToolError();

  const [outputMode, setOutputMode] = useState<OutputMode>("text");
  const [pageRange, setPageRange] = useState("");
  const [extractedText, setExtractedText] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [copied, setCopied] = useState(false);

  async function extract() {
    if (isProcessing) return;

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
    } catch (err: unknown) {
      if (!isAbortError(err))
        reportError(`Extraction error: ${errorMessage(err)}`);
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
    if (!extractedText) return;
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

      {/* Settings */}
      <fieldset
        className={shared.panel}
        disabled={isProcessing}
        onChange={() => {
          setExtractedText(null);
          setCopied(false);
        }}
      >
        <h3 className={shared.sectionTitle}>Extraction Settings</h3>

        <div className={shared.stack}>
          <FormField id="output-mode" label="Output Format">
            <select
              id="output-mode"
              value={outputMode}
              onChange={(e) => setOutputMode(e.target.value as OutputMode)}
              className={shared.select}
            >
              <option value="text">Plain Text</option>
              <option value="html">HTML</option>
            </select>
          </FormField>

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
            loading={isProcessing}
            label="Extract Text"
            loadingLabel="Extracting..."
          />
        )}
      </fieldset>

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
