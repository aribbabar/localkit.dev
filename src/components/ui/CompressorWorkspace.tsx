import { useState, useEffect, useRef, type ReactNode } from "react";
import ConverterWorkspace from "./ConverterWorkspace";
import {
  downloadBlob,
  downloadZip,
  formatDecimalSize,
  type DownloadFile,
} from "../../lib/files";
import { useObjectUrl } from "../../hooks/useObjectUrl";
import shared from "./Shared.module.css";
import styles from "./CompressorWorkspace.module.css";

type CompressedFile = DownloadFile & { codec?: string };
interface Result {
  file: File;
  output?: CompressedFile;
  error?: string;
}
interface Props {
  kind: "image" | "video";
  accept: string;
  hint: string;
  accepts: (file: File) => boolean;
  compress: (
    file: File,
    target: number | undefined,
    progress: (fraction: number) => void,
  ) => Promise<CompressedFile>;
  cancel: () => void;
  settings: (target: number | undefined, files: File[]) => ReactNode;
}

export function Choices({
  labels,
  selected,
  onSelect,
}: {
  labels: string[];
  selected: number;
  onSelect: (index: number) => void;
}) {
  return (
    <div className={styles.choices}>
      {labels.map((label, i) => (
        <button
          key={label}
          type="button"
          aria-pressed={selected === i}
          onClick={() => onSelect(i)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function Comparison({
  file,
  output,
  video,
}: {
  file: File;
  output: DownloadFile;
  video: boolean;
}) {
  const before = useObjectUrl(file);
  const after = useObjectUrl(output.blob);
  const [split, setSplit] = useState(50);
  const [zoom, setZoom] = useState(1);
  if (!before || !after) return null;
  if (video)
    return (
      <div className={styles.players}>
        {[before, after].map((url, i) => (
          <figure key={url}>
            <figcaption>{i ? "Compressed" : "Original"}</figcaption>
            <video controls preload="metadata" src={url} />
          </figure>
        ))}
      </div>
    );
  return (
    <div className={styles.stack}>
      <div className={styles.viewport}>
        <div className={styles.compare} style={{ width: zoom * 100 + "%" }}>
          <img
            src={after}
            alt="Compressed"
            style={{ clipPath: "inset(0 0 0 " + split + "%)" }}
          />
          <img
            src={before}
            alt="Original"
            style={{ clipPath: "inset(0 " + (100 - split) + "% 0 0)" }}
          />
          <span style={{ left: split + "%" }} />
        </div>
      </div>
      <label>
        Original / Compressed
        <input
          type="range"
          value={split}
          onChange={(e) => setSplit(+e.target.value)}
        />
      </label>
      <label>
        Zoom · {zoom}×
        <input
          type="range"
          min="1"
          max="4"
          step=".25"
          value={zoom}
          onChange={(e) => setZoom(+e.target.value)}
        />
      </label>
    </div>
  );
}

function savings(before: number, after: number) {
  return (
    formatDecimalSize(before) +
    " → " +
    formatDecimalSize(after) +
    " · " +
    (after >= before
      ? "Already optimized"
      : Math.min(99.9, Math.round(1000 * (1 - after / before)) / 10) +
        "% saved")
  );
}

function Results({ results, video }: { results: Result[]; video: boolean }) {
  const [preview, setPreview] = useState<number>();
  const [packing, setPacking] = useState(false);
  const [error, setError] = useState(false);
  const downloads: DownloadFile[] = [];
  let before = 0,
    after = 0;
  for (const { file, output } of results) {
    if (!output) continue;
    before += file.size;
    after += Math.min(file.size, output.blob.size);
    if (output.blob.size < file.size) downloads.push(output);
  }
  async function zip() {
    setPacking(true);
    setError(false);
    try {
      await downloadZip(downloads, "compressed.zip");
    } catch {
      setError(true);
    } finally {
      setPacking(false);
    }
  }
  return (
    <section
      className={shared.panel + " " + styles.results}
      aria-label="Results"
    >
      <div className={styles.line}>
        <h2 className={shared.heading}>Results</h2>
        {before > 0 && results.length > 1 && (
          <strong>{savings(before, after)}</strong>
        )}
        {downloads.length > 1 && (
          <button
            className={shared.secondaryButton}
            disabled={packing}
            onClick={zip}
          >
            {packing ? "Packing…" : "Download ZIP (" + downloads.length + ")"}
          </button>
        )}
      </div>
      {error && (
        <p role="alert">
          Couldn’t create a ZIP. Download each file separately.
        </p>
      )}
      {results.map(({ file, output, error }, i) => (
        <div key={i} className={styles.result}>
          <div className={styles.line}>
            <div className={styles.name}>
              <strong>{file.name}</strong>
              {error && <p role="alert">{error}</p>}
              {output && (
                <p>
                  {savings(file.size, output.blob.size)}
                  {output.codec && " · " + output.codec}
                </p>
              )}
            </div>
            {output && (
              <>
                <button
                  aria-expanded={preview === i}
                  className={styles.link}
                  onClick={() => setPreview(preview === i ? undefined : i)}
                >
                  {preview === i ? "Close preview" : "Compare"}
                </button>
                <button
                  className={shared.secondaryButton}
                  onClick={() => downloadBlob(output.blob, output.name)}
                >
                  {output.blob.size >= file.size
                    ? "Download anyway"
                    : "Download"}
                </button>
              </>
            )}
          </div>
          {output && preview === i && (
            <Comparison file={file} output={output} video={video} />
          )}
        </div>
      ))}
    </section>
  );
}

export default function CompressorWorkspace({
  kind,
  accept,
  hint,
  accepts,
  compress,
  cancel,
  settings,
}: Props) {
  const video = kind === "video";
  const [files, setFiles] = useState<File[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  const [message, setMessage] = useState("");
  const [limit, setLimit] = useState(false);
  const [size, setSize] = useState(video ? "25" : "200");
  const [unit, setUnit] = useState(video ? "MB" : "KB");
  const shortcuts = ["8", "10", "25", "50", "100"];
  const target = limit
    ? Math.floor(Number(size) * (unit === "KB" ? 1000 : 1000000))
    : undefined;
  const [active, setActive] = useState<number>();
  const [progress, setProgress] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const busy = active !== undefined;
  const stopped = useRef(false);
  useEffect(
    () => () => {
      stopped.current = true;
      cancel();
    },
    [cancel],
  );
  useEffect(() => {
    if (active === undefined) return;
    const start = Date.now();
    const timer = setInterval(
      () => setSeconds(Math.floor((Date.now() - start) / 1000)),
      1000,
    );
    return () => clearInterval(timer);
  }, [active]);
  function update(next: File[], error = "") {
    setFiles(next);
    setResults([]);
    setMessage(error);
  }
  async function run() {
    stopped.current = false;
    setResults([]);
    setMessage("");
    for (const [index, file] of files.entries()) {
      setActive(index);
      setProgress(0);
      setSeconds(0);
      try {
        const output = await compress(file, target, setProgress);
        if (stopped.current) break;
        setResults((prev) => [...prev, { file, output }]);
      } catch (err) {
        if (stopped.current) break;
        const error =
          err instanceof Error ? err.message : "Couldn’t compress this file.";
        setResults((prev) => [...prev, { file, error }]);
      }
    }
    setActive(undefined);
  }
  return (
    <>
      {message && (
        <p role="status" className={styles.notice}>
          {message}
        </p>
      )}
      <ConverterWorkspace
        action="compress"
        kind={kind}
        accept={accept}
        hint={hint}
        files={files}
        disabled={busy}
        onAdd={(added) => {
          const valid = added.filter(accepts);
          update(
            [...files, ...valid],
            valid.length === added.length
              ? ""
              : "Skipped unsupported files. " + hint,
          );
        }}
        onClear={() => update([])}
        onRemove={(i) => update(files.filter((_, j) => i !== j))}
      >
        <form
          className={shared.panel + " " + styles.stack}
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy) void run();
          }}
        >
          <fieldset className={styles.stack} disabled={busy}>
            <h2 className={shared.heading}>Compression</h2>
            <Choices
              labels={["By quality", "By file size"]}
              selected={Number(limit)}
              onSelect={(i) => setLimit(!!i)}
            />
            {limit && (
              <>
                <div>
                  Maximum per file
                  <div className={styles.target}>
                    <input
                      className={shared.input}
                      aria-label="Maximum per file"
                      type="number"
                      min="0.001"
                      step="any"
                      required
                      value={size}
                      onChange={(e) => setSize(e.target.value)}
                    />
                    <select
                      className={shared.select}
                      aria-label="Size unit"
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                    >
                      <option>KB</option>
                      <option>MB</option>
                    </select>
                  </div>
                </div>
                {video && (
                  <Choices
                    labels={shortcuts.map((n) => n + " MB")}
                    selected={unit === "MB" ? shortcuts.indexOf(size) : -1}
                    onSelect={(i) => {
                      setUnit("MB");
                      setSize(shortcuts[i]);
                    }}
                  />
                )}
              </>
            )}
            {settings(target, files)}
          </fieldset>
          {busy ? (
            <>
              <p role="status">
                File {active + 1} of {files.length} · {seconds}s elapsed
                {progress > 0 && progress < 1 && seconds > 0
                  ? " · ~" +
                    Math.ceil((seconds * (1 - progress)) / progress) +
                    "s left"
                  : ""}
              </p>
              <progress
                aria-label="Compression progress"
                value={progress || undefined}
                max={1}
              />
              {progress > 0 && <span>{Math.round(progress * 100)}%</span>}
              <button
                className={styles.submit}
                type="button"
                onClick={() => {
                  stopped.current = true;
                  cancel();
                  setMessage("Compression cancelled.");
                }}
              >
                Cancel
              </button>
            </>
          ) : (
            <button className={styles.submit} type="submit">
              {results.length ? "Recompress" : "Compress"} {files.length} {kind}
              {files.length === 1 ? "" : "s"}
            </button>
          )}
        </form>
        {results.length > 0 && <Results results={results} video={video} />}
      </ConverterWorkspace>
    </>
  );
}
