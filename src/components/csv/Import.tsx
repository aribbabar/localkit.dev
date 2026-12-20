import { useState, useRef } from "react";
import { ClipboardTextIcon } from "@phosphor-icons/react/dist/ssr/ClipboardText";
import ImageDropZone from "../ui/ImageDropZone";
import ui from "../ui/Shared.module.css";
import s from "./CsvApp.module.css";
import { Check, Delimiter } from "./Workspace";
export const sample =
  "ID,Name,Team,City,Plan,Seats\n001,Ava Chen,Design,Toronto,Pro,12\n002,Eli Davis,Product,Austin,Free,3\n003,Maya Shah,Engineering,London,Team,24\n004,Noah Park,Marketing,Seoul,Pro,8\n005,Sofia Ruiz,Design,Madrid,Team,16\n006,Leo Martin,Sales,Paris,Free,2\n007,Amara Okafor,Product,Lagos,Pro,10\n008,Kai Ito,Engineering,Tokyo,Team,32";
export type Source = {
  name: string;
  text: string;
  header: boolean;
  delimiter: string;
};
export const initial: Source = {
  name: "",
  text: "",
  header: true,
  delimiter: "",
};
export function Import({
  onFiles,
  title,
  json,
  source,
  update,
}: {
  onFiles?: (files: File[]) => void;
  title: string;
  json: boolean;
  source: Source;
  update: (value: Source) => void;
}) {
  const [drag, setDrag] = useState(false);
  const [paste, setPaste] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const subject = json ? "JSON" : "CSV";
  async function read(file?: File) {
    if (!file) return;
    try {
      const text = await file.text();
      if (!text.trim()) throw Error();
      update({ ...source, text, name: file.name });
      setError("");
      setPaste(false);
    } catch {
      setError("Choose a readable, nonempty text file.");
    }
  }
  return (
    <section
      className={s.stack}
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        if (onFiles) onFiles(Array.from(e.dataTransfer.files));
        else read(e.dataTransfer.files[0]);
      }}
    >
      <div className={s.bar}>
        <h2 className={ui.heading}>{title}</h2>
        <button className={s.link} onClick={() => setPaste(!paste)}>
          <ClipboardTextIcon />
          {paste ? "Choose file" : "Paste data"}
        </button>
      </div>
      <input
        aria-label={title + " file"}
        ref={input}
        type="file"
        multiple={!!onFiles}
        hidden
        accept={json ? ".json,.txt" : ".csv,.tsv,.txt"}
        onChange={(e) => {
          if (onFiles) onFiles(Array.from(e.target.files ?? []));
          else read(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {paste ? (
        <textarea
          className={ui.input}
          aria-label={title + " data"}
          placeholder={
            json
              ? "Paste an array of JSON objects"
              : "Paste CSV or cells from Excel or Google Sheets"
          }
          value={source.text}
          onChange={(e) =>
            update({ ...source, text: e.target.value, name: "" })
          }
        />
      ) : source.text ? (
        <div className={ui.panel}>
          <div className={s.bar}>
            <strong>{source.name || "Pasted data"}</strong>
            <button className={s.link} onClick={() => update(initial)}>
              Remove
            </button>
          </div>
          <pre className={s.snippet}>{source.text.slice(0, 600)}</pre>
        </div>
      ) : (
        <ImageDropZone
          dragging={drag}
          subject={onFiles ? "CSV files" : "a " + subject + " file"}
          formats={
            json ? "JSON array of objects" : "CSV, TSV or delimited text"
          }
          onBrowse={() => input.current?.click()}
        />
      )}
      {error && <p role="alert">{error}</p>}
      {!json && (
        <div className={s.bar}>
          <Delimiter
            value={source.delimiter}
            set={(delimiter) => update({ ...source, delimiter })}
            auto
          />
          <Check
            label="First row contains headers"
            value={source.header}
            set={(header) => update({ ...source, header })}
          />
        </div>
      )}
    </section>
  );
}
