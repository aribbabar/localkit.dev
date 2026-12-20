import OpenIn from "./OpenIn";
import { csv } from "../../lib/csv";
import { useState } from "react";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import { downloadZip, downloadBlob, formatSize } from "../../lib/files";
import type { Sheet } from "../../lib/csv";
import { Preview } from "./Workspace";
import ui from "../ui/Shared.module.css";
import s from "./CsvApp.module.css";
import b from "./Batch.module.css";

export type Output = Sheet & { name: string; blob: Blob; label?: string };
export default function BatchPreview({
  files,
  archive,
  header = true,
  title,
}: {
  files: Output[];
  archive: string;
  header?: boolean;
  title: string;
}) {
  const [index, select] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, report] = useState("");
  const current = Math.min(index, files.length - 1);
  const file = files[current];
  if (!file) return <p role="alert">No files to export.</p>;
  async function save() {
    setBusy(true);
    report("");
    try {
      await downloadZip(files, archive);
    } catch {
      report("Could not create the ZIP. Download individual files instead.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={s.stack}>
      <div className={s.bar}>
        <span className={s.note}>
          {files.length}{" "}
          {files.length === 1
            ? title.slice(0, -1).toLowerCase()
            : title.toLowerCase()}{" "}
          · {formatSize(files.reduce((n, f) => n + f.blob.size, 0))} total
        </span>
        <button className={s.main} disabled={busy} onClick={save}>
          <DownloadSimpleIcon />
          {busy ? "Preparing ZIP…" : "Download all as ZIP"}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className={b.layout}>
        <aside className={ui.card}>
          <div className={s.caption}>
            <h3>{title}</h3>
            <span>{files.length}</span>
          </div>
          <div className={b.list}>
            {files.map((f, i) => (
              <button
                key={i}
                className={b.item}
                aria-pressed={current === i}
                onClick={() => select(i)}
              >
                <strong>{f.label || f.name}</strong>
                <span>
                  {f.rows.length} {f.rows.length === 1 ? "row" : "rows"} ·{" "}
                  {formatSize(f.blob.size)}
                </span>
              </button>
            ))}
          </div>
        </aside>
        <div className={s.stack}>
          <div className={s.bar}>
            <h2 className={ui.heading}>{file.name}</h2>
            <OpenIn
              get={() => ({
                name: file.name,
                text: csv(file, ",", header),
                header,
                delimiter: ",",
              })}
            />
            <button
              className={ui.secondaryButton}
              onClick={() => downloadBlob(file.blob, file.name)}
            >
              <DownloadSimpleIcon />
              Download {file.name.endsWith(".tsv") ? "TSV" : "CSV"}
            </button>
          </div>
          {file.headers.length ? (
            <Preview key={current} sheet={file} />
          ) : (
            <p className={s.note}>This worksheet is empty.</p>
          )}
        </div>
      </div>
    </div>
  );
}
