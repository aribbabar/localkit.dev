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

export default function MergePdf() {
  const { reportError, errorNotice } = useToolError();

  const [files, setFiles] = useState<File[]>([]);
  const [result, setResult] = useState<DownloadFile | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });

  function addFiles(newFiles: File[]) {
    setFiles((prev) => [...prev, ...newFiles]);
    setResult(null);
  }

  function removeFile(index: number) {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  }

  function reorderFiles(from: number, to: number) {
    setFiles((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }

  function clearAll() {
    setFiles([]);
    setResult(null);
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
    } catch (err: any) {
      if (err?.name !== "AbortError")
        reportError(`Merge error: ${err?.message ?? String(err)}`);
    } finally {
      setIsProcessing(false);
    }
  }

  return (
    <div className={shared.sections}>
      {errorNotice}
      {isProcessing && <CancelProcessing cancel={lib.cancel} />}

      <PdfDropZone
        onFiles={addFiles}
        label="Drop PDF files here"
        hint="or click to browse"
      >
        <p className={shared.fileHint}>
          Upload 2 or more PDFs to merge them into one
        </p>
        <p className={shared.hint}>Drag files in the list below to reorder</p>
      </PdfDropZone>

      {files.length > 0 && (
        <FileList
          files={files}
          onRemove={removeFile}
          onClear={clearAll}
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
          onDownloadAll={() => downloadBlob(result.blob, result.name)}
        />
      )}
    </div>
  );
}
