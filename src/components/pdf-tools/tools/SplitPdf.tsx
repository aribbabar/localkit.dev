import { errorMessage, isAbortError } from "../../../lib/errors";
import PagePicker from "../PagePicker";
import type { PdfDocumentProps } from "../shared";
import shared from "../../ui/Shared.module.css";
import styles from "./SplitPdf.module.css";
import CancelProcessing from "../../CancelProcessing";
import { type DownloadFile, toDownloadFile } from "../../../lib/files";
import { downloadZip } from "../../../lib/files";
import { useToolError } from "../../../hooks/useToolError";
import { useState } from "react";

import {
  ProgressBar,
  ResultsList,
  ActionButton,
  downloadBlob,
} from "../shared";

import * as lib from "../../../workers/pdf";

type SplitMode = "range" | "every" | "each";

export default function SplitPdf({ file, pageCount }: PdfDocumentProps) {
  const { reportError, errorNotice } = useToolError();

  const [splitMode, setSplitMode] = useState<SplitMode>("each");
  const [rangeInput, setRangeInput] = useState("");
  const [everyN, setEveryN] = useState(1);
  const [results, setResults] = useState<DownloadFile[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });

  async function split() {
    if (isProcessing) return;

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
    } catch (err: unknown) {
      if (!isAbortError(err)) reportError(`Split error: ${errorMessage(err)}`);
    } finally {
      setIsProcessing(false);
    }
  }

  async function downloadAll() {
    setIsZipping(true);
    try {
      await downloadZip(results, "localkit-split-pdfs.zip");
    } catch (err: unknown) {
      if (!isAbortError(err)) reportError(`Zip error: ${errorMessage(err)}`);
    } finally {
      setIsZipping(false);
    }
  }

  return (
    <div className={shared.sections}>
      {errorNotice}
      {isProcessing && <CancelProcessing cancel={lib.cancel} />}

      {/* Split mode selector */}
      <fieldset
        className={shared.panel}
        disabled={isProcessing}
        onChange={() => setResults([])}
      >
        <div className={styles.options}>
          {(["each", "every", "range"] as const).map((mode) => (
            <label key={mode} className={styles.option}>
              <input
                type="radio"
                name="splitMode"
                value={mode}
                checked={splitMode === mode}
                onChange={() => {
                  setSplitMode(mode);
                  setRangeInput("");
                  reportError("");
                }}
                className={styles.radio}
              />
              {mode === "each"
                ? "One PDF per page"
                : mode === "every"
                  ? "Split every N pages"
                  : "Selection as one PDF"}
            </label>
          ))}
        </div>
        {splitMode === "every" && (
          <label className={styles.interval}>
            Pages per PDF
            <input
              type="number"
              min="1"
              max={pageCount}
              value={everyN}
              onChange={(e) =>
                setEveryN(
                  Math.max(
                    1,
                    Math.min(pageCount, Math.floor(Number(e.target.value))),
                  ),
                )
              }
              className={styles.count}
            />
          </label>
        )}
        <PagePicker
          file={file}
          pageCount={pageCount}
          value={rangeInput}
          onChange={(value) => {
            setSplitMode("range");
            setRangeInput(value);
            setResults([]);
            reportError("");
          }}
        />
        <ActionButton
          disabled={splitMode === "range" && !rangeInput.trim()}
          onClick={split}
          loading={isProcessing}
          label="Split PDF"
          loadingLabel="Splitting..."
        />
      </fieldset>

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
