import { errorMessage, isAbortError } from "../../../lib/errors";
import PagePicker from "../PagePicker";
import type { PdfDocumentProps } from "../shared";
import shared from "../../ui/Shared.module.css";
import CancelProcessing from "../../CancelProcessing";
import { type DownloadFile, toDownloadFile } from "../../../lib/files";
import { useToolError } from "../../../hooks/useToolError";
import { useState } from "react";

import { ResultsList, ActionButton, downloadBlob } from "../shared";

import * as lib from "../../../workers/pdf";

export default function ExtractPages({ file, pageCount }: PdfDocumentProps) {
  const { reportError, errorNotice } = useToolError();

  const [rangeInput, setRangeInput] = useState("");
  const [result, setResult] = useState<DownloadFile | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  async function extract() {
    if (isProcessing || !rangeInput.trim()) return;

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
    } catch (err: unknown) {
      if (!isAbortError(err))
        reportError(`Extract error: ${errorMessage(err)}`);
    } finally {
      setIsProcessing(false);
    }
  }

  return (
    <div className={shared.sections}>
      {errorNotice}
      {isProcessing && <CancelProcessing cancel={lib.cancel} />}

      {/* Page range input */}
      <fieldset className={shared.panel} disabled={isProcessing}>
        <PagePicker
          file={file}
          pageCount={pageCount}
          value={rangeInput}
          onChange={(value) => {
            setRangeInput(value);
            setResult(null);
            reportError("");
          }}
        />
        <ActionButton
          onClick={extract}
          loading={isProcessing}
          label="Extract Pages"
          loadingLabel="Extracting..."
          disabled={!rangeInput.trim()}
        />
      </fieldset>

      {result && (
        <ResultsList
          files={[result]}
          onDownload={() => downloadBlob(result.blob, result.name)}
        />
      )}
    </div>
  );
}
