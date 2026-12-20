import { useState, useRef } from "react";
import { ClipboardTextIcon } from "@phosphor-icons/react/dist/ssr/ClipboardText";
import { TableIcon } from "@phosphor-icons/react/dist/ssr/Table";
import ImageDropZone from "../ui/ImageDropZone";
import ui from "../ui/Shared.module.css";
import s from "./CsvApp.module.css";
import { csv, parseSheet, fromJson, toJson, type Sheet } from "../../lib/csv";
import { Check, Delimiter, Direction } from "./Workspace";
import Cleaner from "./Cleaner";
import Diff from "./Diff";
import Editor from "./Editor";
import Converter from "./Converter";

const sample =
  "ID,Name,Team,City,Plan,Seats\n001,Ava Chen,Design,Toronto,Pro,12\n002,Eli Davis,Product,Austin,Free,3\n003,Maya Shah,Engineering,London,Team,24\n004,Noah Park,Marketing,Seoul,Pro,8\n005,Sofia Ruiz,Design,Madrid,Team,16\n006,Leo Martin,Sales,Paris,Free,2\n007,Amara Okafor,Product,Lagos,Pro,10\n008,Kai Ito,Engineering,Tokyo,Team,32";
const revised =
  sample
    .replace("Free,3", "Pro,6")
    .replace("London", "Berlin")
    .replace(/004,.*\n/, "") + "\n009,Olivia King,Sales,Sydney,Pro,9";
const messy =
  sample
    .replace("Ava Chen", "  Ava Chen ")
    .replace("Toronto", "Toronto   ")
    .replace("Eli Davis", " Eli Davis")
    .replace("003,", "\n003,") + "\n005,Sofia Ruiz,Design,Madrid,Team,16";

export type Source = {
  name: string;
  text: string;
  header: boolean;
  delimiter: string;
};
const initial: Source = { name: "", text: "", header: true, delimiter: "" };
function Import({
  title,
  json,
  source,
  update,
}: {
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
        read(e.dataTransfer.files[0]);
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
        hidden
        accept={json ? ".json,.txt" : ".csv,.tsv,.txt"}
        onChange={(e) => {
          read(e.target.files?.[0]);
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
          subject={"a " + subject + " file"}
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
export default function CsvApp({ mode }: { mode: string }) {
  const diff = mode === "csv-diff",
    convert = mode === "csv-to-json";
  const [a, setA] = useState(initial),
    [b, setB] = useState(initial);
  const [json, setJson] = useState(false);
  const edited = useRef<Sheet | null>(null);
  const [data, setData] = useState<Sheet[]>([]);
  const [error, setError] = useState("");
  function open(first: Source, second: Source) {
    try {
      const parse = (x: Source) => parseSheet(x.text, x.delimiter, x.header);
      setData(
        diff
          ? [parse(first), parse(second)]
          : [json ? fromJson(first.text) : parse(first)],
      );
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  function demo() {
    const first = {
      ...initial,
      name: json ? "teams.json" : "teams.csv",
      text: json
        ? toJson(parseSheet(sample))
        : mode === "csv-cleaner"
          ? messy
          : sample,
    };
    const second = { ...initial, name: "teams-updated.csv", text: revised };
    setA(first);
    if (diff) setB(second);
    open(first, second);
  }
  return (
    <div className={s.app}>
      {!data.length ? (
        <div className={ui.panel}>
          {convert && (
            <div className={ui.fieldGroup}>
              <Direction
                json={json}
                onChange={() => {
                  setJson(!json);
                  setA(initial);
                  setError("");
                }}
              />
            </div>
          )}
          <div className={diff ? s.pair : s.single}>
            <Import
              title={diff ? "Original" : json ? "JSON input" : "Spreadsheet"}
              source={a}
              update={setA}
              json={json}
            />
            {diff && (
              <Import title="Updated" source={b} update={setB} json={false} />
            )}
          </div>
          {error && <p role="alert">{error}</p>}
          <div className={s.bottom}>
            <button className={ui.secondaryButton} onClick={demo}>
              <TableIcon size={16} />
              Try sample data
            </button>
            <button
              className={s.main}
              disabled={!a.text.trim() || (diff && !b.text.trim())}
              onClick={() => open(a, b)}
            >
              {diff
                ? "Compare files"
                : convert
                  ? "Convert"
                  : mode === "csv-cleaner"
                    ? "Preview cleanup"
                    : "Open spreadsheet"}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className={s.bar}>
            {!diff ? (
              <span className={s.file}>
                <TableIcon size={18} />
                {a.name || "Pasted data"}
              </span>
            ) : (
              <h2 className={ui.heading}>Compare files</h2>
            )}
            <button
              className={s.link}
              onClick={() => {
                if (edited.current) {
                  setA({
                    ...a,
                    delimiter: ",",
                    text: csv(edited.current, ",", a.header),
                  });
                  edited.current = null;
                }
                setData([]);
              }}
            >
              Back to input
            </button>
          </div>
          {diff ? (
            <Diff
              a={data[0]}
              b={data[1]}
              names={[a.name, b.name]}
              replace={(side) => {
                if (side === 0) setA(initial);
                else setB(initial);
                setData([]);
              }}
            />
          ) : convert ? (
            <Converter
              source={a}
              update={setA}
              json={json}
              switchMode={setJson}
            />
          ) : mode === "csv-cleaner" ? (
            <Cleaner sheet={data[0]} header={a.header} />
          ) : (
            <Editor
              onChange={(sheet) => {
                edited.current = sheet;
              }}
              sheet={data[0]}
              header={a.header}
            />
          )}
        </>
      )}
    </div>
  );
}
