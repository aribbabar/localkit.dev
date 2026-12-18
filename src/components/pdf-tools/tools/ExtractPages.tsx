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
    <div className="space-y-6">
      {errorNotice}
      {isProcessing && <CancelProcessing cancel={lib.cancel} />}

      {!file ? (
        <PdfDropZone
          onFiles={handleFile}
          multiple={false}
          label="Drop a PDF file here"
          hint="or click to browse"
        >
          <p className="mt-1.5 text-xs text-text-muted">
            Extract specific pages into a new PDF
          </p>
        </PdfDropZone>
      ) : (
        <>
          {/* File info */}
          <div className="rounded-xl border border-border-card bg-bg-card p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-text-primary">
                  {file.name}
                </p>
                <p className="text-xs text-text-muted">
                  {formatSize(file.size)} &middot; {pageCount} page
                  {pageCount !== 1 ? "s" : ""}
                </p>
              </div>
              <button
                type="button"
                disabled={isProcessing}
                onClick={clearAll}
                className="text-xs text-text-muted transition-colors hover:text-accent-red"
              >
                Change file
              </button>
            </div>
          </div>

          {/* Page range input */}
          <div className="rounded-xl border border-border-card bg-bg-card p-5">
            <h3 className="font-display mb-4 text-sm font-semibold text-text-primary">
              Pages to Extract
            </h3>

            <div>
              <label
                htmlFor="extract-range"
                className="mb-1.5 block text-xs font-medium text-text-secondary"
              >
                Page Range
              </label>
              <input
                type="text"
                id="extract-range"
                placeholder={`e.g. 1-3, 5, 7-10  (total: ${pageCount} pages)`}
                value={rangeInput}
                onChange={(e) => setRangeInput(e.target.value)}
                className="w-full rounded-lg border border-border-card bg-bg-secondary px-3 py-2 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-border-card-hover focus:ring-1 focus:ring-border-card-hover"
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
