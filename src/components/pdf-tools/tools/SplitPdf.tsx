import shared from "../../ui/Shared.module.css";
import styles from "./SplitPdf.module.css";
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
          <p className={shared.fileHint}>Split a PDF into multiple files</p>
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

          {/* Split mode selector */}
          <div className={shared.panel}>
            <h3 className={shared.sectionTitle}>Split Mode</h3>

            <div className={styles.options}>
              <label className={styles.option}>
                <input
                  type="radio"
                  name="splitMode"
                  value="each"
                  checked={splitMode === "each"}
                  onChange={() => setSplitMode("each")}
                  className={styles.radio}
                />
                <span className={shared.description}>
                  Split into individual pages
                </span>
              </label>

              <label className={styles.option}>
                <input
                  type="radio"
                  name="splitMode"
                  value="every"
                  checked={splitMode === "every"}
                  onChange={() => setSplitMode("every")}
                  className={styles.radio}
                />
                <span className={shared.description}>Split every</span>
                {splitMode === "every" && (
                  <input
                    type="number"
                    min="1"
                    max={pageCount}
                    value={everyN}
                    onChange={(e) =>
                      setEveryN(Math.max(1, parseInt(e.target.value, 10) || 1))
                    }
                    className={styles.count}
                  />
                )}
                {splitMode === "every" && (
                  <span className={shared.description}>page(s)</span>
                )}
              </label>

              <label className={styles.option}>
                <input
                  type="radio"
                  name="splitMode"
                  value="range"
                  checked={splitMode === "range"}
                  onChange={() => setSplitMode("range")}
                  className={styles.radio}
                />
                <span className={shared.description}>Extract page range</span>
              </label>

              {splitMode === "range" && (
                <input
                  type="text"
                  placeholder="e.g. 1-3, 5, 7-10"
                  value={rangeInput}
                  onChange={(e) => setRangeInput(e.target.value)}
                  className={shared.input}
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
