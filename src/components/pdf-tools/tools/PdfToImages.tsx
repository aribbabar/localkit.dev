import type { PdfDocumentProps } from "../shared";
import shared from "../../ui/Shared.module.css";
import CancelProcessing from "../../CancelProcessing";
import { type DownloadFile, toDownloadFile } from "../../../lib/files";
import { downloadZip } from "../../../lib/files";
import { useToolError } from "../../../hooks/useToolError";
import { useState } from "react";
import type { ImageFormat } from "../../../lib/mupdf";
import styles from "../PdfToolsApp.module.css";
import {
  ProgressBar,
  ResultsList,
  ActionButton,
  downloadBlob,
} from "../shared";

import * as lib from "../../../workers/pdf";

const DPI_OPTIONS = [
  { value: 72, label: "72 DPI (screen)" },
  { value: 150, label: "150 DPI (default)" },
  { value: 300, label: "300 DPI (print)" },
  { value: 600, label: "600 DPI (high quality)" },
];

export default function PdfToImages({ file, pageCount }: PdfDocumentProps) {
  const { reportError, errorNotice } = useToolError();

  const [format, setFormat] = useState<ImageFormat>("png");
  const [dpi, setDpi] = useState(150);
  const [quality, setQuality] = useState(85);
  const [pageRange, setPageRange] = useState("");
  const [results, setResults] = useState<DownloadFile[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });

  async function convert() {
    if (isProcessing) return;

    reportError("");
    setIsProcessing(true);
    setResults([]);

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

      setProgress({ done: 0, total: indices?.length ?? pageCount });
      const output = await lib.pdfToImages(
        file,
        format,
        dpi,
        quality,
        indices,
        (done, total) => setProgress({ done, total }),
      );
      setResults(output.map(toDownloadFile));
    } catch (err: any) {
      if (err?.name !== "AbortError")
        reportError(`Conversion error: ${err?.message ?? String(err)}`);
    } finally {
      setIsProcessing(false);
    }
  }

  async function downloadAll() {
    setIsZipping(true);
    try {
      await downloadZip(results, "localkit-pdf-images.zip");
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

      {/* Settings */}
      <fieldset
        className={shared.panel}
        disabled={isProcessing}
        onChange={() => setResults([])}
      >
        <h3 className={shared.sectionTitle}>Conversion Settings</h3>

        <div className={shared.stack}>
          {/* Format */}
          <div>
            <label htmlFor="img-format" className={shared.fieldLabel}>
              Image Format
            </label>
            <select
              id="img-format"
              value={format}
              onChange={(e) => setFormat(e.target.value as ImageFormat)}
              className={shared.select}
            >
              <option value="png">PNG (lossless)</option>
              <option value="jpeg">JPEG (lossy, smaller)</option>
            </select>
          </div>

          {/* DPI */}
          <div>
            <label htmlFor="dpi-select" className={shared.fieldLabel}>
              Resolution (DPI)
            </label>
            <select
              id="dpi-select"
              value={dpi}
              onChange={(e) => setDpi(Number(e.target.value))}
              className={shared.select}
            >
              {DPI_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* JPEG quality */}
          {format === "jpeg" && (
            <div>
              <label htmlFor="jpeg-quality" className={shared.labelRow}>
                <span>Quality</span>
                <span className={shared.value}>{quality}%</span>
              </label>
              <input
                type="range"
                id="jpeg-quality"
                min="10"
                max="100"
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className={`${styles.qualityRange} ${shared.control}`}
              />
            </div>
          )}

          {/* Page range */}
          <div>
            <label htmlFor="page-range" className={shared.fieldLabel}>
              Page Range <span className={shared.muted}>(optional)</span>
            </label>
            <input
              type="text"
              id="page-range"
              placeholder={`e.g. 1-3, 5  (all ${pageCount} pages if empty)`}
              value={pageRange}
              onChange={(e) => setPageRange(e.target.value)}
              className={shared.input}
            />
          </div>
        </div>

        <ActionButton
          onClick={convert}
          loading={isProcessing}
          label="Convert to Images"
          loadingLabel="Converting..."
        />
      </fieldset>

      {isProcessing && (
        <ProgressBar
          done={progress.done}
          total={progress.total}
          label="Converting pages..."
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
