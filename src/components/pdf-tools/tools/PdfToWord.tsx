import shared from "../../ui/Shared.module.css";
import styles from "./PdfToWord.module.css";
import CancelProcessing from "../../CancelProcessing";
import { type DownloadFile, toDownloadFile } from "../../../lib/files";
import { usePdfFile } from "../usePdfFile";
import { useToolError } from "../../../hooks/useToolError";
import { useState } from "react";
import {
  PdfDropZone,
  ActionButton,
  ProgressBar,
  ResultsList,
  downloadBlob,
  formatSize,
} from "../shared";

import * as lib from "../../../workers/pdf";

export default function PdfToWord() {
  const { reportError, errorNotice } = useToolError();

  const { file, pageCount, loadFile, clearFile } = usePdfFile(reportError);
  const [pageRange, setPageRange] = useState("");
  const [result, setResult] = useState<DownloadFile | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });

  async function handleFile(files: File[]) {
    if (!files.length) return;
    const f = files[0];

    setResult(null);

    await loadFile(f);
  }
  function clearAll() {
    clearFile();
    setResult(null);
    setProgress({ done: 0, total: 0 });
  }

  async function convert() {
    if (!file || !pageCount || isProcessing) return;

    reportError("");
    setIsProcessing(true);
    setResult(null);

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

      const total = indices?.length ?? pageCount;
      setProgress({ done: 0, total });

      const converted = await lib.pdfToDocx(file, indices, (done, t) => {
        setProgress({ done, total: t });
      });

      setResult(toDownloadFile(converted));
    } catch (err: any) {
      if (err?.name !== "AbortError")
        reportError(`Conversion error: ${err?.message ?? String(err)}`);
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
            Convert PDF to Word document (.docx)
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

          {/* Settings */}
          <div className={shared.panel}>
            <h3 className={shared.sectionTitle}>Conversion Settings</h3>

            <div>
              <label htmlFor="word-page-range" className={shared.fieldLabel}>
                Page Range <span className={shared.muted}>(optional)</span>
              </label>
              <input
                type="text"
                id="word-page-range"
                placeholder={`e.g. 1-3, 5  (all ${pageCount} pages if empty)`}
                value={pageRange}
                onChange={(e) => setPageRange(e.target.value)}
                className={shared.input}
              />
            </div>

            <p className={styles.note}>
              Preserves text formatting (bold, italic, font sizes) and embedded
              images. Complex layouts may be approximated.
            </p>

            {!result && (
              <ActionButton
                onClick={convert}
                loading={isProcessing || !pageCount}
                label="Convert to Word"
                loadingLabel={pageCount ? "Converting..." : "Reading PDF…"}
              />
            )}
          </div>
        </>
      )}

      {isProcessing && progress.total > 0 && (
        <ProgressBar
          done={progress.done}
          total={progress.total}
          label="Converting pages..."
        />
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
