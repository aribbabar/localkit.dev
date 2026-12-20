import ui from "../ui/Shared.module.css";
import s from "./CsvApp.module.css";
import { useMemo, useRef, useState } from "react";
import { formatSize } from "../../lib/files";
import type { Source } from "./Import";
import { parseSheet, fromJson, csv, toJson } from "../../lib/csv";
import {
  Check,
  Delimiter,
  Direction,
  Preview,
  Save,
  attempt,
} from "./Workspace";
function Highlight({ text, json }: { text: string; json: boolean }) {
  if (text.length > 150000)
    return (
      <pre className={s.output} aria-label="Converted output" tabIndex={0}>
        {text}
      </pre>
    );
  const tokens = json
    ? text.split(/("(?:\\.|[^"\\])*"(?=\s*:)|"(?:\\.|[^"\\])*")/g)
    : text.split(/("(?:[^"]|"")*"|,)/g);
  return (
    <pre className={s.output} aria-label="Converted output" tabIndex={0}>
      {tokens.map((token, i) =>
        i % 2 ? (
          <span
            key={i}
            data-token={
              json && tokens[i + 1]?.trimStart().startsWith(":")
                ? "key"
                : token === ","
                  ? "delimiter"
                  : "value"
            }
          >
            {token}
          </span>
        ) : (
          token
        ),
      )}
    </pre>
  );
}
export default function Converter({
  source,
  update,
  json,
  switchMode,
}: {
  source: Source;
  update: (source: Source) => void;
  json: boolean;
  switchMode: (v: boolean) => void;
}) {
  const [indent, setIndent] = useState(2);
  const [arrays, setArrays] = useState(false),
    [omit, setOmit] = useState(false),
    [copied, report] = useState("");
  const { data: sheet, error } = useMemo(
    () =>
      attempt(() =>
        json
          ? fromJson(source.text)
          : parseSheet(source.text, source.delimiter, source.header),
      ),
    [source, json],
  );
  const output = useMemo(
    () =>
      sheet
        ? attempt(() =>
            json ? csv(sheet) : toJson(sheet, !indent, arrays, indent, omit),
          )
        : { data: undefined, error: undefined },
    [sheet, json, indent, arrays, omit],
  );
  const text = output.data;
  const original = useRef<Source | null>(null);
  function reverse() {
    if (!sheet || !text) return;
    const next = original.current ?? {
      ...source,
      text,
      delimiter: ",",
      header: true,
      name: json ? "records.csv" : "records.json",
    };
    original.current = source;
    switchMode(!json);
    update(next);
  }
  return (
    <div className={s.stack}>
      <div className={s.bar}>
        <Direction json={json} onChange={reverse} disabled={!text} />
        {text && (
          <div className={ui.actions}>
            <button
              className={ui.secondaryButton}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(text);
                  report("Copied");
                } catch {
                  report("Copy failed");
                }
                setTimeout(() => report(""), 1800);
              }}
            >
              {copied || "Copy"}
            </button>
            <Save
              transfer={json ? { delimiter: ",", header: true } : undefined}
              name={json ? "records.csv" : "records.json"}
              get={() => text}
            />
          </div>
        )}
      </div>
      {!json && (
        <div className={`${ui.panel} ${s.tools}`}>
          <Delimiter
            auto
            value={source.delimiter}
            set={(delimiter) => {
              original.current = null;
              update({ ...source, delimiter });
            }}
          />
          <label className={ui.inline}>
            Structure
            <select
              className={ui.select}
              value={Number(arrays)}
              onChange={(e) => setArrays(e.target.value === "1")}
            >
              <option value={0}>Objects</option>
              <option value={1}>Arrays</option>
            </select>
          </label>
          <label className={ui.inline}>
            Indent
            <select
              className={ui.select}
              value={indent}
              onChange={(e) => setIndent(Number(e.target.value))}
            >
              <option value={0}>Compact</option>
              <option value={2}>2 spaces</option>
              <option value={4}>4 spaces</option>
            </select>
          </label>
          <Check
            label="Header row"
            value={source.header}
            set={(header) => {
              original.current = null;
              update({ ...source, header });
            }}
          />
          {!arrays && (
            <Check
              label="Omit empty fields"
              value={omit}
              set={(v) => {
                original.current = null;
                setOmit(v);
              }}
            />
          )}
        </div>
      )}
      <div className={s.pair}>
        <div className={s.stack}>
          <div className={ui.card}>
            <div className={s.caption}>
              <h3>Source {json ? "JSON" : "CSV"}</h3>
              <span>Editable</span>
            </div>
            <textarea
              aria-label="Source data"
              spellCheck={false}
              className={s.source}
              value={source.text}
              onChange={(e) => {
                original.current = null;
                update({ ...source, text: e.target.value });
              }}
            />
          </div>
          {sheet && (
            <>
              <h3 className={ui.heading}>Data preview</h3>
              <Preview sheet={sheet} />
            </>
          )}
        </div>
        <div className={ui.card}>
          <div className={s.caption}>
            <h3>{json ? "CSV" : "JSON"} output</h3>
            {text && <span>{formatSize(new Blob([text]).size)}</span>}
          </div>
          {text ? (
            <Highlight text={text} json={!json} />
          ) : (
            <p role="alert">{error || output.error}</p>
          )}
        </div>
      </div>
    </div>
  );
}
