import { errorMessage, isAbortError } from "../../../lib/errors";
import type { PdfDocumentProps } from "../shared";
import shared from "../../ui/Shared.module.css";
import styles from "./PdfToWord.module.css";
import CancelProcessing from "../../CancelProcessing";
import { type DownloadFile, toDownloadFile } from "../../../lib/files";
import { useToolError } from "../../../hooks/useToolError";
import { useState } from "react";
import {
  ActionButton,
  ProgressBar,
  ResultsList,
  downloadBlob,
} from "../shared";

import * as lib from "../../../workers/pdf";

export default function PdfToWord({ file, pageCount }: PdfDocumentProps) {
  const { reportError, errorNotice } = useToolError();

  const [pageRange, setPageRange] = useState("");
  const [result, setResult] = useState<DownloadFile | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });

  async function convert() {
    if (isProcessing) return;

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
    } catch (err: unknown) {
      if (!isAbortError(err))
        reportError(`Conversion error: ${errorMessage(err)}`);
    } finally {
      setIsProcessing(false);
    }
  }

  return (
    <div className={shared.sections}>
      {errorNotice}
      {isProcessing && <CancelProcessing cancel={lib.cancel} />}

      {/* Settings */}
      <fieldset
        className={shared.panel}
        disabled={isProcessing}
        onChange={() => setResult(null)}
      >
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
            loading={isProcessing}
            label="Convert to Word"
            loadingLabel="Converting..."
          />
        )}
      </fieldset>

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
        />
      )}
    </div>
  );
}
