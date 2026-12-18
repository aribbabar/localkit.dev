import CancelProcessing from "../../CancelProcessing";
import { type DownloadFile, toDownloadFile } from "../../../lib/files";
import { usePdfFile } from "../usePdfFile";
import { downloadZip } from "../../../lib/files";
import { useToolError } from "../../../hooks/useToolError";
import { useState } from "react";

import {
  PdfDropZone,
  ProgressBar,
  ResultsList,
  ActionButton,
  downloadBlob,
  formatSize,
} from "../shared";

import * as lib from "../../../workers/pdf";

type SplitMode = "range" | "every" | "each";

export default function SplitPdf() {
  const { reportError, errorNotice } = useToolError();

  const { file, pageCount, loadFile, clearFile } = usePdfFile(reportError);
  const [splitMode, setSplitMode] = useState<SplitMode>("each");
  const [rangeInput, setRangeInput] = useState("");
  const [everyN, setEveryN] = useState(1);
  const [results, setResults] = useState<DownloadFile[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });

  async function handleFile(files: File[]) {
    if (!files.length) return;
    const f = files[0];

    setResults([]);

    await loadFile(f);
  }
  function clearAll() {
    clearFile();
    setResults([]);
  }

  async function split() {
    if (!file || !pageCount || isProcessing) return;

    reportError("");
    setIsProcessing(true);
    setResults([]);

    try {
      let ranges: number[][];

      if (splitMode === "each") {
        ranges = Array.from({ length: pageCount }, (_, i) => [i]);
      } else if (splitMode === "every") {
        ranges = lib.splitEveryNPages(pageCount, Math.max(1, everyN));
      } else {
        const indices = lib.parsePageRange(rangeInput, pageCount);
        if (!indices.length) {
          reportError("No valid pages in the specified range.");
          setIsProcessing(false);
          return;
        }
        ranges = [indices];
      }

      setProgress({ done: 0, total: ranges.length });
      const output = await lib.splitPdf(file, ranges, (done, total) =>
        setProgress({ done, total }),
      );
      setResults(output.map(toDownloadFile));
    } catch (err: any) {
      if (err?.name !== "AbortError")
        reportError(`Split error: ${err?.message ?? String(err)}`);
    } finally {
      setIsProcessing(false);
    }
  }

  async function downloadAll() {
    if (results.length === 1) {
      downloadBlob(results[0].blob, results[0].name);
      return;
    }
    setIsZipping(true);
    try {
      await downloadZip(results, "localkit-split-pdfs.zip");
    } catch (err: any) {
      if (err?.name !== "AbortError")
        reportError(`Zip error: ${err?.message ?? String(err)}`);
    } finally {
      setIsZipping(false);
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
            Split a PDF into multiple files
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

          {/* Split mode selector */}
          <div className="rounded-xl border border-border-card bg-bg-card p-5">
            <h3 className="font-display mb-4 text-sm font-semibold text-text-primary">
              Split Mode
            </h3>

            <div className="space-y-3">
              <label className="flex cursor-pointer items-center gap-3">
                <input
                  type="radio"
                  name="splitMode"
                  value="each"
                  checked={splitMode === "each"}
                  onChange={() => setSplitMode("each")}
                  className="accent-accent-red"
                />
                <span className="text-xs text-text-secondary">
                  Split into individual pages
                </span>
              </label>

              <label className="flex cursor-pointer items-center gap-3">
                <input
                  type="radio"
                  name="splitMode"
                  value="every"
                  checked={splitMode === "every"}
                  onChange={() => setSplitMode("every")}
                  className="accent-accent-red"
                />
                <span className="text-xs text-text-secondary">Split every</span>
                {splitMode === "every" && (
                  <input
                    type="number"
                    min="1"
                    max={pageCount}
                    value={everyN}
                    onChange={(e) =>
                      setEveryN(Math.max(1, parseInt(e.target.value, 10) || 1))
                    }
                    className="w-16 rounded-lg border border-border-card bg-bg-secondary px-2 py-1 text-xs text-text-primary outline-none focus:border-border-card-hover"
                  />
                )}
                {splitMode === "every" && (
                  <span className="text-xs text-text-secondary">page(s)</span>
                )}
              </label>

              <label className="flex cursor-pointer items-center gap-3">
                <input
                  type="radio"
                  name="splitMode"
                  value="range"
                  checked={splitMode === "range"}
                  onChange={() => setSplitMode("range")}
                  className="accent-accent-red"
                />
                <span className="text-xs text-text-secondary">
                  Extract page range
                </span>
              </label>

              {splitMode === "range" && (
                <input
                  type="text"
                  placeholder="e.g. 1-3, 5, 7-10"
                  value={rangeInput}
                  onChange={(e) => setRangeInput(e.target.value)}
                  className="w-full rounded-lg border border-border-card bg-bg-secondary px-3 py-2 text-sm text-text-primary placeholder:text-text-muted outline-none focus:border-border-card-hover focus:ring-1 focus:ring-border-card-hover"
                />
              )}
            </div>

            <ActionButton
              onClick={split}
              loading={isProcessing || !pageCount}
              label="Split PDF"
              loadingLabel={pageCount ? "Splitting..." : "Reading PDF…"}
            />
          </div>
        </>
      )}

      {isProcessing && (
        <ProgressBar
          done={progress.done}
          total={progress.total}
          label="Splitting PDF..."
        />
      )}

      {results.length > 0 && (
        <ResultsList
          files={results}
          onDownload={(i) => downloadBlob(results[i].blob, results[i].name)}
          onDownloadAll={downloadAll}
          isZipping={isZipping}
        />
      )}
    </div>
  );
}
