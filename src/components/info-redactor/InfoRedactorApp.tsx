import shared from "../ui/Shared.module.css";
import styles from "./InfoRedactorApp.module.css";
import CancelProcessing from "../CancelProcessing";
import {
  cancel,
  extractTextFromFile,
  detectEntities,
  applyRedactions as applyText,
  redactPdf,
  createRedactedTextFile,
} from "../../workers/redact";
import { formatSize, downloadBlob } from "../../lib/files";
import { useToolError } from "../../hooks/useToolError";
import { useState, useCallback } from "react";
import type {
  EntityType,
  RedactionEngine,
  RedactionStyle,
  DetectedEntity,
  ConvertedFile,
} from "../../lib/redactor";

type Step = "upload" | "configure" | "preview" | "done";

const ENTITY_OPTIONS: {
  type: EntityType;
  label: string;
  description: string;
}[] = [
  { type: "name", label: "Names", description: "People's names" },
  { type: "email", label: "Emails", description: "Email addresses" },
  { type: "phone", label: "Phone Numbers", description: "Phone numbers" },
  { type: "ssn", label: "SSN", description: "Social Security Numbers" },
  { type: "address", label: "Addresses", description: "Street addresses" },
  { type: "url", label: "URLs", description: "Web links" },
  {
    type: "organization",
    label: "Organizations",
    description: "Company & org names",
  },
  {
    type: "location",
    label: "Locations",
    description: "Cities, countries, places",
  },
];

const ACCEPTED_EXTENSIONS = [".pdf", ".txt", ".md"];

export default function InfoRedactorApp() {
  const { reportError, errorNotice } = useToolError();

  const [file, setFile] = useState<File | null>(null);
  const [step, setStep] = useState<Step>("upload");
  const [extractedText, setExtractedText] = useState("");
  const [redactedText, setRedactedText] = useState("");
  const [entities, setEntities] = useState<DetectedEntity[]>([]);
  const [result, setResult] = useState<ConvertedFile | null>(null);

  // Options
  const [selectedTypes, setSelectedTypes] = useState<EntityType[]>([
    "name",
    "email",
    "phone",
    "ssn",
  ]);
  const [engine, setEngine] = useState<RedactionEngine>("compromise");
  const [style, setStyle] = useState<RedactionStyle>("placeholder");

  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  const isPdf = file?.name.toLowerCase().endsWith(".pdf");

  const handleFiles = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f) return;

    const ext = f.name.split(".").pop()?.toLowerCase();
    if (!ext || !ACCEPTED_EXTENSIONS.includes(`.${ext}`)) {
      reportError("Please upload a PDF, TXT, or Markdown file.");
      return;
    }

    reportError("");
    setExtractedText("");
    setFile(f);
    setResult(null);
    setEntities([]);
    setRedactedText("");
    // PDFs always use black box redaction
    if (ext === "pdf") setStyle("blackbox");
    setStep("configure");

    // Extract text for preview
    try {
      const text = await extractTextFromFile(f);
      setExtractedText(text);
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      reportError(`Failed to read file: ${err?.message ?? String(err)}`);
      setStep("upload");
    }
  }, []);

  async function runDetection() {
    if (!extractedText || selectedTypes.length === 0) return;

    reportError("");
    setIsProcessing(true);
    setProcessingStatus(
      engine === "transformers"
        ? "Loading ML model (first use may take a moment)..."
        : "Analyzing text...",
    );

    try {
      const detected = await detectEntities(extractedText, {
        engine,
        entityTypes: selectedTypes,
        style,
      });

      setEntities(detected);
      setProcessingStatus(`Found ${detected.length} entities`);

      const redacted = await applyText(extractedText, detected, style);
      setRedactedText(redacted);

      setStep("preview");
    } catch (err: any) {
      if (err?.name !== "AbortError")
        reportError(`Detection error: ${err?.message ?? String(err)}`);
    } finally {
      setIsProcessing(false);
      setProcessingStatus("");
    }
  }

  async function handleRedact() {
    if (!file) return;

    reportError("");
    setIsProcessing(true);
    setProcessingStatus("Applying redactions...");

    try {
      let output: ConvertedFile;

      if (isPdf) {
        output = await redactPdf(file, entities, style, (done, total) => {
          setProcessingStatus(`Redacting page ${done}/${total}...`);
        });
      } else {
        const redacted = await applyText(extractedText, entities, style);
        output = await createRedactedTextFile(file.name, redacted);
      }

      setResult(output);
      setStep("done");
    } catch (err: any) {
      if (err?.name !== "AbortError")
        reportError(`Redaction error: ${err?.message ?? String(err)}`);
    } finally {
      setIsProcessing(false);
      setProcessingStatus("");
    }
  }

  function reset() {
    cancel();
    reportError("");
    setFile(null);
    setStep("upload");
    setExtractedText("");
    setRedactedText("");
    setEntities([]);
    setResult(null);
  }

  function toggleEntityType(type: EntityType) {
    setSelectedTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type],
    );
  }

  // ── Render ──

  return (
    <div className={shared.sections}>
      {errorNotice}
      {isProcessing && <CancelProcessing cancel={cancel} />}

      {/* Step: Upload */}
      {step === "upload" && (
        <div
          className={`${shared.dropZone} ${
            isDragging ? styles.dragging : shared.dragIdle
          }`}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files) {
              handleFiles(Array.from(e.dataTransfer.files));
            }
          }}
        >
          <input
            type="file"
            accept=".pdf,.txt,.md"
            className={shared.fileInput}
            onChange={(e) => {
              if (e.target.files) {
                handleFiles(Array.from(e.target.files));
                e.target.value = "";
              }
            }}
          />

          <div className={styles.badge}>
            <svg
              className={styles.uploadIcon}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
              />
            </svg>
          </div>

          <p className={shared.heading}>
            Drop a file here{" "}
            <span className={styles.accent}>or click to browse</span>
          </p>
          <p className={shared.fileHint}>
            Supports PDF, TXT, and Markdown files
          </p>
        </div>
      )}

      {/* Step: Configure */}
      {step === "configure" && file && (
        <>
          {/* File info */}
          <div className={shared.panel}>
            <div className={shared.splitRow}>
              <div className={shared.row}>
                <div className={styles.fileBadge}>
                  <svg
                    className={shared.infoIcon}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z"
                    />
                  </svg>
                </div>
                <div>
                  <p className={shared.title}>{file.name}</p>
                  <p className={shared.caption}>{formatSize(file.size)}</p>
                </div>
              </div>
              <button type="button" onClick={reset} className={styles.clear}>
                Change file
              </button>
            </div>
          </div>

          {/* Entity type selection */}
          <div className={shared.panel}>
            <h3 className={styles.title}>What to Redact</h3>
            <p className={styles.description}>
              Select the types of sensitive information to detect
            </p>

            <div className={styles.categories}>
              {ENTITY_OPTIONS.map((opt) => (
                <button
                  key={opt.type}
                  type="button"
                  onClick={() => toggleEntityType(opt.type)}
                  className={`${styles.category} ${
                    selectedTypes.includes(opt.type)
                      ? styles.selected
                      : styles.idle
                  }`}
                >
                  <p className={styles.categoryName}>{opt.label}</p>
                  <p className={shared.microcopy}>{opt.description}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Engine selection */}
          <div className={shared.panel}>
            <h3 className={styles.title}>Detection Engine</h3>
            <p className={styles.description}>
              Choose between speed and accuracy
            </p>

            <div className={styles.options}>
              <button
                type="button"
                onClick={() => setEngine("compromise")}
                className={`${styles.option} ${
                  engine === "compromise" ? styles.active : shared.optionIdle
                }`}
              >
                <div className={styles.optionHeader}>
                  <div
                    className={`${styles.radio} ${
                      engine === "compromise"
                        ? styles.checked
                        : styles.unchecked
                    }`}
                  />
                  <span className={styles.label}>Compromise.js</span>
                  <span className={styles.badgeSuccess}>Fast</span>
                </div>
                <p className={styles.detail}>
                  Rule-based NLP library. Fast and runs instantly. Good for
                  common patterns.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setEngine("transformers")}
                className={`${styles.option} ${
                  engine === "transformers" ? styles.active : shared.optionIdle
                }`}
              >
                <div className={styles.optionHeader}>
                  <div
                    className={`${styles.radio} ${
                      engine === "transformers"
                        ? styles.checked
                        : styles.unchecked
                    }`}
                  />
                  <span className={styles.label}>Transformers.js</span>
                  <span className={styles.badgeWarning}>ML Model</span>
                </div>
                <p className={styles.detail}>
                  BERT-based NER model. More accurate but slower on first load
                  (about 109 MB for the model, plus the runtime).
                </p>
              </button>
            </div>
          </div>

          {/* Redaction style — only for text/md files; PDFs always use black box */}
          {isPdf ? (
            <div className={shared.panel}>
              <h3 className={styles.title}>Redaction Style</h3>
              <p className={shared.caption}>
                PDF redactions use black box overlay — the original text is
                permanently removed and replaced with an opaque rectangle.
              </p>
            </div>
          ) : (
            <div className={shared.panel}>
              <h3 className={styles.title}>Redaction Style</h3>
              <p className={styles.description}>
                How redacted content should appear
              </p>

              <div className={styles.options}>
                <button
                  type="button"
                  onClick={() => setStyle("placeholder")}
                  className={`${styles.option} ${
                    style === "placeholder" ? styles.active : shared.optionIdle
                  }`}
                >
                  <div className={styles.heading}>
                    <div
                      className={`${styles.radio} ${
                        style === "placeholder"
                          ? styles.checked
                          : styles.unchecked
                      }`}
                    />
                    <span className={styles.label}>Placeholders</span>
                  </div>
                  <p className={styles.example}>John Smith &rarr; [NAME]</p>
                </button>

                <button
                  type="button"
                  onClick={() => setStyle("blackbox")}
                  className={`${styles.option} ${
                    style === "blackbox" ? styles.active : shared.optionIdle
                  }`}
                >
                  <div className={styles.heading}>
                    <div
                      className={`${styles.radio} ${
                        style === "blackbox" ? styles.checked : styles.unchecked
                      }`}
                    />
                    <span className={styles.label}>Black Box</span>
                  </div>
                  <p className={styles.example}>
                    John Smith &rarr; {"\u2588\u2588\u2588\u2588\u2588\u2588"}
                  </p>
                </button>
              </div>
            </div>
          )}

          {/* Scan button */}
          <button
            type="button"
            onClick={runDetection}
            disabled={
              isProcessing || !extractedText || selectedTypes.length === 0
            }
            className={styles.process}
          >
            {isProcessing
              ? processingStatus || "Processing..."
              : "Scan for Sensitive Information"}
          </button>
        </>
      )}

      {/* Step: Preview */}
      {step === "preview" && (
        <>
          {/* Entity summary */}
          <div className={shared.panel}>
            <div className={shared.sectionHeader}>
              <h3 className={shared.heading}>Detected Entities</h3>
              <button
                type="button"
                onClick={() => setStep("configure")}
                className={styles.clear}
              >
                Re-scan
              </button>
            </div>

            {entities.length === 0 ? (
              <p className={shared.caption}>
                No sensitive information detected with current settings.
              </p>
            ) : (
              <>
                {/* Entity count badges */}
                <div className={styles.tags}>
                  {Object.entries(
                    entities.reduce(
                      (acc, e) => {
                        acc[e.type] = (acc[e.type] || 0) + 1;
                        return acc;
                      },
                      {} as Record<string, number>,
                    ),
                  ).map(([type, count]) => (
                    <span key={type} className={styles.tag}>
                      {ENTITY_OPTIONS.find((e) => e.type === type)?.label ??
                        type}
                      <span className={styles.count}>{count}</span>
                    </span>
                  ))}
                </div>

                {/* Entity list */}
                <div className={styles.matches}>
                  {entities.map((entity, i) => (
                    <div key={`${entity.start}-${i}`} className={styles.match}>
                      <span className={styles.type}>{entity.type}</span>
                      <span className={styles.value}>{entity.text}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Preview diff */}
          <div className={shared.panel}>
            <h3 className={shared.panelTitle}>Preview</h3>
            <div className={styles.preview}>
              <pre className={styles.text}>{redactedText || extractedText}</pre>
            </div>
          </div>

          {/* Warning */}
          <div className={styles.warning}>
            <p className={styles.message}>
              <span className={styles.emphasis}>Note:</span> Automated redaction
              may not catch all sensitive information. Always review the results
              before sharing.
            </p>
          </div>

          {/* Apply button */}
          <button
            type="button"
            onClick={handleRedact}
            disabled={isProcessing || entities.length === 0}
            className={styles.process}
          >
            {isProcessing
              ? processingStatus || "Applying..."
              : `Apply ${entities.length} Redaction${entities.length !== 1 ? "s" : ""}`}
          </button>
        </>
      )}

      {/* Step: Done */}
      {step === "done" && result && (
        <>
          {/* Success */}
          <div className={styles.result}>
            <div className={styles.resultHeader}>
              <div className={styles.successBadge}>
                <svg
                  className={styles.successIcon}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M4.5 12.75l6 6 9-13.5"
                  />
                </svg>
              </div>
              <div>
                <p className={styles.resultTitle}>Redaction Complete</p>
                <p className={shared.caption}>
                  {entities.length} item{entities.length !== 1 ? "s" : ""}{" "}
                  redacted
                </p>
              </div>
            </div>

            <div className={styles.actions}>
              <div className={shared.fileDetails}>
                <p className={shared.fileName}>{result.name}</p>
                <p className={shared.microcopy}>
                  {formatSize(result.buffer.byteLength)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => downloadBlob(result.blob, result.name)}
                className={styles.download}
              >
                Download
              </button>
            </div>
          </div>

          {/* Redact another */}
          <button type="button" onClick={reset} className={styles.restart}>
            Redact Another File
          </button>
        </>
      )}
    </div>
  );
}
