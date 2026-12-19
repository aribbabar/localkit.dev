import shared from "../../ui/Shared.module.css";
import CancelProcessing from "../../CancelProcessing";
import { type DownloadFile, toDownloadFile } from "../../../lib/files";
import { usePdfFile } from "../usePdfFile";
import { useToolError } from "../../../hooks/useToolError";
import { useState } from "react";

import {
  PdfDropZone,
  ResultsList,
  ActionButton,
  downloadBlob,
  formatSize,
} from "../shared";

import * as lib from "../../../workers/pdf";

export default function ExtractPages() {
  const { reportError, errorNotice } = useToolError();

  const { file, pageCount, loadFile, clearFile } = usePdfFile(reportError);
  const [rangeInput, setRangeInput] = useState("");
  const [result, setResult] = useState<DownloadFile | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  async function handleFile(files: File[]) {
    if (!files.length) return;
    const f = files[0];

    setResult(null);

    await loadFile(f);
  }
  function clearAll() {
    clearFile();
    setResult(null);
  }

  async function extract() {
    if (!file || !pageCount || isProcessing || !rangeInput.trim()) return;

    reportError("");
    setIsProcessing(true);
    setResult(null);

    try {
      const indices = lib.parsePageRange(rangeInput, pageCount);

      if (!indices.length) {
        reportError("No valid pages in the specified range.");
        setIsProcessing(false);
        return;
      }

      const output = await lib.extractPages(file, indices);
      setResult(toDownloadFile(output));
    } catch (err: any) {
      if (err?.name !== "AbortError")
        reportError(`Extract error: ${err?.message ?? String(err)}`);
    } finally {
      setIsProcessing(false);
    }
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
          <p className={shared.fileHint}>
            Extract specific pages into a new PDF
          </p>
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

          {/* Page range input */}
          <div className={shared.panel}>
            <h3 className={shared.sectionTitle}>Pages to Extract</h3>

            <div>
              <label htmlFor="extract-range" className={shared.fieldLabel}>
                Page Range
              </label>
              <input
                type="text"
                id="extract-range"
                placeholder={`e.g. 1-3, 5, 7-10  (total: ${pageCount} pages)`}
                value={rangeInput}
                onChange={(e) => setRangeInput(e.target.value)}
                className={shared.input}
              />
            </div>

            <ActionButton
              onClick={extract}
              loading={isProcessing || !pageCount}
              label="Extract Pages"
              loadingLabel={pageCount ? "Extracting..." : "Reading PDF…"}
              disabled={!rangeInput.trim()}
            />
          </div>
        </>
      )}

      {result && (
        <ResultsList
          files={[result]}
          onDownload={() => downloadBlob(result.blob, result.name)}
          onDownloadAll={() => downloadBlob(result.blob, result.name)}
        />
      )}
    </div>
  );
}
