import { errorMessage, isAbortError } from "../../../lib/errors";
import shared from "../../ui/Shared.module.css";
import CancelProcessing from "../../CancelProcessing";
import { type DownloadFile, toDownloadFile } from "../../../lib/files";
import { useToolError } from "../../../hooks/useToolError";
import { useState } from "react";

import {
  PdfDropZone,
  FileList,
  ProgressBar,
  ResultsList,
  ActionButton,
  downloadBlob,
} from "../shared";

import * as lib from "../../../workers/pdf";

export default function MergePdf({
  files,
  onChange,
}: {
  files: File[];
  onChange: (files: File[]) => void;
}) {
  const { reportError, errorNotice } = useToolError();

  const [result, setResult] = useState<DownloadFile | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });

  function updateFiles(next: File[]) {
    setResult(null);
    reportError("");
    onChange(next);
  }
  function addFiles(newFiles: File[]) {
    updateFiles([...files, ...newFiles]);
  }
  function reorderFiles(from: number, to: number) {
    const next = [...files];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    updateFiles(next);
  }
  async function merge() {
    if (files.length < 2 || isProcessing) return;
    reportError("");
    setIsProcessing(true);
    setResult(null);
    setProgress({ done: 0, total: files.length });

    try {
      const { mergePdfs } = lib;
      const merged = await mergePdfs(files, (done, total) =>
        setProgress({ done, total }),
      );
      setResult(toDownloadFile(merged));
    } catch (err: unknown) {
      if (!isAbortError(err)) reportError(`Merge error: ${errorMessage(err)}`);
    } finally {
      setIsProcessing(false);
    }
  }

  return (
    <div className={shared.sections}>
      {errorNotice}
      {isProcessing && <CancelProcessing cancel={lib.cancel} />}

      {!files.length ? (
        <PdfDropZone onFiles={addFiles} />
      ) : (
        <FileList
          files={files}
          onAdd={addFiles}
          onRemove={(index) => updateFiles(files.filter((_, i) => i !== index))}
          onClear={() => updateFiles([])}
          disabled={isProcessing}
          onReorder={reorderFiles}
        />
      )}

      {files.length >= 2 && !result && (
        <ActionButton
          onClick={merge}
          loading={isProcessing}
          label={`Merge ${files.length} PDFs`}
          loadingLabel="Merging..."
          disabled={files.length < 2}
        />
      )}

      {isProcessing && (
        <ProgressBar
          done={progress.done}
          total={progress.total}
          label="Merging files..."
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
