import { CheckIcon } from "@phosphor-icons/react/dist/ssr/Check";
import { FileIcon } from "@phosphor-icons/react/dist/ssr/File";
import { UploadSimpleIcon } from "@phosphor-icons/react/dist/ssr/UploadSimple";
import shared from "../ui/Shared.module.css";
import styles from "./InfoRedactorApp.module.css";
import CancelProcessing from "../CancelProcessing";
import {
  cancel,
  extractTextFromFile,
  detectEntities,
  inspectPdf,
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
} from "../../lib/redactor";

import {
  applyRedactions,
  type Area,
  type PageMap,
} from "../../lib/redaction-ranges";
import Review from "./Review";

const labels: Partial<Record<EntityType, string>> = {
  name: "Names",
  email: "Emails",
  phone: "Phone numbers",
  ssn: "SSNs",
  card: "Payment cards",
  address: "Addresses",
  url: "URLs",
  organization: "Organizations",
  location: "Locations",
};
const categories = Object.keys(labels) as EntityType[];

export default function InfoRedactorApp() {
  const { reportError, errorNotice } = useToolError();
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [busy, setBusy] = useState("");
  const [source, setSource] = useState<{
    text: string;
    pages: PageMap[];
    attachments: number;
  }>({ text: "", pages: [], attachments: 0 });
  const [matches, setMatches] = useState<DetectedEntity[] | null>(null);
  const [types, setTypes] = useState<EntityType[]>(categories.slice(0, 5));
  const [engine, setEngine] = useState<RedactionEngine>("compromise");
  const [style, setStyle] = useState<RedactionStyle>("placeholder");
  const [keywords, setKeywords] = useState("");
  const pdf = source.pages.length > 0;
  const scanTypes = types.some((t) =>
    ["name", "organization", "location"].includes(t),
  );
  const scans = source.pages.flatMap((p, i) =>
    source.text.slice(p.start, p.end).trim() ? [] : [i + 1],
  );
  const handleFiles = useCallback(async ([input]: File[]) => {
    if (!input) return;
    if (!/\.(pdf|txt|md)$/i.test(input.name))
      return reportError("Choose a PDF, TXT or Markdown file.");
    setBusy("Reading file…");
    reportError("");
    try {
      const data = /\.pdf$/i.test(input.name)
        ? await inspectPdf(input)
        : { text: await extractTextFromFile(input), pages: [], attachments: 0 };
      if (!data.pages.length && !data.text.trim())
        throw Error("This file is empty.");
      setSource(data);
      setFile(input);
    } catch (e) {
      if (e instanceof Error && e.name !== "AbortError") reportError(e.message);
    } finally {
      setBusy("");
    }
  }, []);
  async function scan() {
    reportError("");
    setBusy(
      engine === "transformers" && scanTypes
        ? "Scanning with local AI…"
        : "Scanning…",
    );
    try {
      setMatches(
        source.text.trim()
          ? await detectEntities(source.text, {
              entityTypes: types,
              engine,
              style,
              keywords: keywords.split(/[,\n]/),
            })
          : [],
      );
    } catch (e) {
      if (e instanceof Error && e.name !== "AbortError") reportError(e.message);
    } finally {
      setBusy("");
    }
  }
  async function save(selected: DetectedEntity[], areas: Area[]) {
    if (!file) return;
    reportError("");
    setBusy("Creating copy…");
    try {
      const result = pdf
        ? await redactPdf(
            file,
            selected,
            "blackbox",
            (i, n) =>
              setBusy(
                i === n ? "Verifying PDF…" : "Redacting page " + i + " of " + n,
              ),
            areas,
          )
        : await createRedactedTextFile(
            file.name,
            applyRedactions(source.text, selected, style),
          );
      downloadBlob(result.blob, result.name);
    } catch (e) {
      if (e instanceof Error && e.name !== "AbortError") reportError(e.message);
    } finally {
      setBusy("");
    }
  }
  return (
    <div className={styles.stack}>
      {errorNotice}
      {busy && <CancelProcessing cancel={cancel} />}
      <fieldset disabled={!!busy} className={styles.stack}>
        {!file &&
          (busy ? (
            <p role="status">{busy}</p>
          ) : (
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
                aria-label="Choose document"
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
                <UploadSimpleIcon
                  aria-hidden="true"
                  className={styles.uploadIcon}
                />
              </div>

              <p className={shared.heading}>
                Drop a file here{" "}
                <span className={styles.accent}>or click to browse</span>
              </p>
              <p className={shared.fileHint}>
                Supports PDF, TXT, and Markdown files
              </p>
            </div>
          ))}
        {file && (
          <>
            <div className={shared.fileRow}>
              <div className={styles.fileBadge}>
                <FileIcon size={21} />
              </div>
              <div className={shared.fileDetails}>
                <p className={shared.fileName}>{file.name}</p>
                <p className={shared.fileSize}>
                  {formatSize(file.size)}
                  {pdf &&
                    " · " +
                      source.pages.length +
                      (source.pages.length === 1 ? " page" : " pages")}
                </p>
              </div>
              {matches && (
                <button
                  className={styles.link}
                  onClick={() => {
                    if (
                      window.confirm(
                        "Return to settings? This clears the current selections and masks.",
                      )
                    ) {
                      setMatches(null);
                      reportError("");
                    }
                  }}
                >
                  Settings
                </button>
              )}
              <button
                className={styles.link}
                onClick={() => {
                  cancel();
                  setFile(null);
                  setMatches(null);
                  setKeywords("");
                  setSource({ text: "", pages: [], attachments: 0 });
                  reportError("");
                }}
              >
                Change file
              </button>
            </div>
            {pdf &&
              (scans.length > 0 ||
                source.pages.some((p) => p.images) ||
                source.attachments > 0) && (
                <div className={styles.warning}>
                  {scans.length > 0
                    ? "No readable text on " +
                      (scans.length === 1 ? "page " : "pages ") +
                      scans.join(", ") +
                      ". Draw masks manually. "
                    : source.pages.some((p) => p.images)
                      ? "Images aren’t scanned. Check them manually. "
                      : ""}
                  {source.attachments > 0 && "Embedded files will be removed."}
                </div>
              )}
            {matches ? (
              <Review
                file={file}
                text={source.text}
                pages={source.pages}
                initial={matches}
                style={style}
                save={save}
                busy={busy}
              />
            ) : (
              <>
                {source.text.trim() && (
                  <div className={shared.panel}>
                    <div className={shared.sectionHeader}>
                      <h2 className={shared.heading}>What to redact</h2>
                      <button
                        className={styles.link}
                        onClick={() =>
                          setTypes(
                            types.length === categories.length
                              ? []
                              : categories,
                          )
                        }
                      >
                        {types.length === categories.length
                          ? "Clear all"
                          : "Select all"}
                      </button>
                    </div>
                    <div className={styles.chips}>
                      {categories.map((t) => (
                        <button
                          key={t}
                          className={styles.chip}
                          aria-pressed={types.includes(t)}
                          onClick={() =>
                            setTypes(
                              types.includes(t)
                                ? types.filter((a) => a !== t)
                                : [...types, t],
                            )
                          }
                        >
                          {types.includes(t) && (
                            <CheckIcon weight="bold" size={14} />
                          )}
                          {labels[t]}
                        </button>
                      ))}
                    </div>
                    <label className={styles.keywords}>
                      Custom keywords
                      <input
                        className={shared.input}
                        value={keywords}
                        onChange={(e) => setKeywords(e.target.value)}
                        placeholder="Separate with commas"
                      />
                    </label>
                    <div className={styles.settings}>
                      {!pdf && (
                        <div className={styles.bar}>
                          <span>Replace with</span>
                          <div
                            className={styles.switcher}
                            role="group"
                            aria-label="Replace with"
                          >
                            <button
                              type="button"
                              aria-pressed={style === "placeholder"}
                              onClick={() => setStyle("placeholder")}
                            >
                              Labels
                            </button>
                            <button
                              type="button"
                              aria-pressed={style === "blackbox"}
                              onClick={() => setStyle("blackbox")}
                            >
                              Black bars
                            </button>
                          </div>
                        </div>
                      )}
                      <div className={styles.aiGroup}>
                        <label className={styles.ai}>
                          <input
                            type="checkbox"
                            disabled={!scanTypes}
                            checked={scanTypes && engine === "transformers"}
                            onChange={(e) =>
                              setEngine(
                                e.target.checked
                                  ? "transformers"
                                  : "compromise",
                              )
                            }
                            aria-describedby="ai-hint"
                          />
                          <span>Enhanced AI detection</span>
                        </label>
                        <span id="ai-hint" className={styles.hint}>
                          {scanTypes
                            ? "~109 MB on first use"
                            : "Select names, organizations or locations to enable"}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
                <button className={styles.process} onClick={scan}>
                  {busy ||
                    (source.text.trim() && (types.length || keywords.trim())
                      ? "Scan document"
                      : "Review manually")}
                </button>
              </>
            )}
          </>
        )}
      </fieldset>
    </div>
  );
}
