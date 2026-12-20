import { lazy, Suspense } from "react";
import { Button } from "../ui/Button";
import { useTransfer } from "./OpenIn";
import type { profile } from "../../lib/csv-insights";
import { profileSample } from "./profile-sample";
import Merger from "./Merger";
import Excel from "./Excel";
import { useState, useRef, useEffect } from "react";
import { TableIcon } from "@phosphor-icons/react/dist/ssr/Table";
import ui from "../ui/Shared.module.css";
import s from "./CsvApp.module.css";
import { csv, parseSheet, fromJson, toJson, type Sheet } from "../../lib/csv";
import { Direction } from "./Workspace";

import { initial, Import, sample, type Source } from "./Import";
const Profiler = lazy(() => import("./Profiler"));
const Anonymizer = lazy(() => import("./Anonymizer"));
const Sql = lazy(() => import("./Sql"));
const Splitter = lazy(() => import("./Splitter"));
const Validator = lazy(() => import("./Validator"));
const Cleaner = lazy(() => import("./Cleaner"));
const Diff = lazy(() => import("./Diff"));
const Editor = lazy(() => import("./Editor"));
const Converter = lazy(() => import("./Converter"));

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

export default function CsvApp({ mode }: { mode: string }) {
  if (mode === "csv-merger")
    return (
      <div className={s.app}>
        <Merger />
      </div>
    );
  if (mode === "excel-to-csv")
    return (
      <div className={s.app}>
        <Excel />
      </div>
    );
  return <SingleTool mode={mode} />;
}
function SingleTool({ mode }: { mode: string }) {
  const anonymizer = mode === "csv-anonymizer",
    sql = mode === "csv-to-sql",
    profiler = mode === "data-profiler";
  const validator = mode === "csv-validator",
    splitter = mode === "csv-splitter";
  const diff = mode === "csv-diff",
    convert = mode === "csv-to-json";
  const [a, setA] = useState(initial),
    [b, setB] = useState(initial);
  const [json, setJson] = useState(false);
  const edited = useRef<Sheet | null>(null);
  const [data, setData] = useState<Sheet[] | null>(null);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState<ReturnType<typeof profile>>();
  const worker = useRef<Worker | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => () => worker.current?.terminate(), []);
  useTransfer((source) => {
    setA(source);
    if (!diff) open(source, initial);
  });
  function cancel() {
    worker.current?.terminate();
    worker.current = null;
    setBusy(false);
  }
  function open(first: Source, second: Source) {
    try {
      setError("");
      const sources = diff ? [first, second] : [first];
      if (
        profiler ||
        (!validator && !convert && sources.some((s) => s.text.length >= 500000))
      ) {
        const task = new Worker(
          new URL("../../lib/csv-import.worker.ts", import.meta.url),
          { type: "module" },
        );
        worker.current = task;
        setBusy(true);
        task.onmessage = ({ data }) => {
          if (worker.current !== task) return;
          cancel();
          if (data.error) {
            setError(data.error);
            return;
          }
          setSummary(data.summary);
          setData(data.sheets);
        };
        task.onerror = () => {
          if (worker.current !== task) return;
          cancel();
          setError("Could not process this file. Try a smaller CSV.");
        };
        task.postMessage({ sources, profiler });
        return;
      }
      const parse = (x: Source) => parseSheet(x.text, x.delimiter, x.header);
      setData(
        diff
          ? [parse(first), parse(second)]
          : validator
            ? []
            : [json ? fromJson(first.text) : parse(first)],
      );
      setError("");
    } catch (e) {
      cancel();
      setError((e as Error).message);
    }
  }
  function demo() {
    const first = {
      ...initial,
      name: profiler ? "subscriptions.csv" : json ? "teams.json" : "teams.csv",
      text: profiler
        ? profileSample()
        : json
          ? toJson(parseSheet(sample))
          : validator
            ? sample
                .replace("Pro,12", "Pro,twelve")
                .replace("Product,Austin", "Product,")
                .replace("Tokyo,Team,32", "Tokyo,Team") +
              "\n005,Sofia Ruiz,Design,Madrid,Team,16"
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
      {busy ? (
        <div className={ui.panel + " " + s.bar}>
          <span role="status">
            {profiler ? "Profiling data…" : "Reading spreadsheet…"}
          </span>
          <button className={s.link} onClick={cancel}>
            Cancel
          </button>
        </div>
      ) : !data ? (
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
              title={
                diff
                  ? "Original"
                  : json
                    ? "JSON input"
                    : splitter
                      ? "Split by row count, file size or column"
                      : validator
                        ? "Check structure, missing values and duplicates"
                        : anonymizer
                          ? "Choose which columns to mask or remove"
                          : sql
                            ? "Generate SQL for PostgreSQL, MySQL or SQLite"
                            : profiler
                              ? "Profile a spreadsheet"
                              : "Spreadsheet"
              }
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
            <Button onClick={demo}>
              <TableIcon size={16} />
              Try sample data
            </Button>
            <button
              className={s.main}
              disabled={!a.text.trim() || (diff && !b.text.trim())}
              onClick={() => open(a, b)}
            >
              {diff
                ? "Compare files"
                : validator
                  ? "Validate CSV"
                  : splitter
                    ? "Preview split"
                    : convert
                      ? "Convert"
                      : mode === "csv-cleaner"
                        ? "Preview cleanup"
                        : anonymizer
                          ? "Review masking rules"
                          : sql
                            ? "Generate SQL"
                            : profiler
                              ? "Profile data"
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
                setSummary(undefined);
                setData(null);
              }}
            >
              Back to input
            </button>
          </div>
          <Suspense fallback={<span role="status">Opening results…</span>}>
            {anonymizer ? (
              <Anonymizer sheet={data[0]} header={a.header} />
            ) : sql ? (
              <Sql sheet={data[0]} header={a.header} />
            ) : profiler ? (
              summary && <Profiler result={summary} source={a} />
            ) : validator ? (
              <Validator source={a} update={setA} />
            ) : splitter ? (
              <Splitter sheet={data[0]} header={a.header} />
            ) : diff ? (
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
          </Suspense>
        </>
      )}
    </div>
  );
}
