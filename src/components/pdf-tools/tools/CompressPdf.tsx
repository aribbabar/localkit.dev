import { errorMessage, isAbortError } from "../../../lib/errors";
import type { PdfDocumentProps } from "../shared";
import shared from "../../ui/Shared.module.css";
import styles from "./CompressPdf.module.css";
import CancelProcessing from "../../CancelProcessing";
import { type DownloadFile, toDownloadFile } from "../../../lib/files";
import { useToolError } from "../../../hooks/useToolError";
import { useState } from "react";

import { ResultsList, ActionButton, downloadBlob, formatSize } from "../shared";

import * as lib from "../../../workers/pdf";

export default function CompressPdf({ file }: PdfDocumentProps) {
  const { reportError, errorNotice } = useToolError();

  const [result, setResult] = useState<DownloadFile | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  async function compress() {
    if (isProcessing) return;

    reportError("");
    setIsProcessing(true);
    setResult(null);

    try {
      const { compressPdf } = lib;
      const output = await compressPdf(file);
      setResult(toDownloadFile(output));
    } catch (err: unknown) {
      if (!isAbortError(err))
        reportError(`Compress error: ${errorMessage(err)}`);
    } finally {
      setIsProcessing(false);
    }
  }

  const savings = result
    ? ((1 - result.blob.size / file.size) * 100).toFixed(1)
    : null;

  return (
    <div className={shared.sections}>
      {errorNotice}
      {isProcessing && <CancelProcessing cancel={lib.cancel} />}

      {/* Compress info */}
      <div className={shared.panel}>
        <h3 className={shared.panelTitle}>Compression</h3>
        <p className={shared.caption}>
          Removes unused objects, compresses streams, and linearizes the PDF for
          faster web loading. Compression is lossless.
        </p>

        {!result && (
          <ActionButton
            onClick={compress}
            loading={isProcessing}
            label="Compress PDF"
            loadingLabel="Compressing..."
          />
        )}
      </div>

      {result && (
        <>
          {/* Size comparison */}
          <div className={shared.panel}>
            <div className={styles.metrics}>
              <div>
                <p className={shared.caption}>Original</p>
                <p className={styles.before}>{formatSize(file.size)}</p>
              </div>
              <div>
                <p className={shared.caption}>Compressed</p>
                <p className={styles.after}>{formatSize(result.blob.size)}</p>
              </div>
              <div>
                <p className={shared.caption}>Savings</p>
                <p
                  className={`${styles.change} ${
                    Number(savings) > 0 ? shared.success : shared.muted
                  }`}
                >
                  {Number(savings) > 0 ? `${savings}%` : "No reduction"}
                </p>
              </div>
            </div>
          </div>

          <ResultsList
            files={[result]}
            onDownload={() => downloadBlob(result.blob, result.name)}
          />
        </>
      )}
    </div>
  );
}
