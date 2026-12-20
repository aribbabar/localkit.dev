import { useMemo, useState } from "react";
import { TableIcon } from "@phosphor-icons/react/dist/ssr/Table";
import SegmentedControl from "../ui/SegmentedControl";
import { csv, parseSheet } from "../../lib/csv";
import { merge, type JoinMode } from "../../lib/csv-batch";
import { Import, initial, sample, type Source } from "./Import";
import { attempt, Check, Delimiter, Preview, Save } from "./Workspace";
import ui from "../ui/Shared.module.css";
import s from "./CsvApp.module.css";
import b from "./Batch.module.css";

export default function Merger() {
  const [sources, setSources] = useState<Source[]>([]);
  const [draft, setDraft] = useState(initial);
  const [mode, choose] = useState("Stack rows");
  const [join, setJoin] = useState<JoinMode>("All keys");
  const [key, setKey] = useState("");
  const [include, setInclude] = useState(false);
  const [delimiter, setDelimiter] = useState(",");
  const [busy, setBusy] = useState(false);
  const [error, report] = useState("");
  const [adding, show] = useState(false);
  const parsed = useMemo(
    () =>
      sources.map((source) =>
        attempt(() => ({
          ...parseSheet(source.text, source.delimiter, source.header),
          name: source.name,
        })),
      ),
    [sources],
  );
  const sheets = useMemo(
    () => parsed.flatMap((p) => (p.data ? [p.data] : [])),
    [parsed],
  );
  const common =
    sheets[0]?.headers.filter((h) =>
      sheets.every((sheet) => sheet.headers.includes(h)),
    ) ?? [];
  const active = common.includes(key) ? key : common[0];
  const joining = mode === "Join by key";
  const result = useMemo(
    () =>
      attempt(() => {
        if (parsed.some((p) => p.error))
          throw Error("Fix or remove unreadable inputs.");
        if (joining && !active)
          throw Error("Choose files that share a column name.");
        return merge(sheets, joining ? active : "", join, include);
      }),
    [parsed, sheets, joining, active, join, include],
  );
  function append(files: Source[]) {
    setSources((old) => [...old, ...files]);
    setDraft(initial);
    show(false);
    report("");
  }
  async function read(files: File[]) {
    if (!files.length || busy) return;
    setBusy(true);
    try {
      append(
        await Promise.all(
          files.map(async (file) => ({
            ...draft,
            name: file.name,
            text: await file.text(),
          })),
        ),
      );
    } catch {
      report(
        "Could not read these files. Choose text spreadsheets and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  function demo() {
    const lines = sample.split("\n");
    append([
      {
        ...initial,
        name: "teams-east.csv",
        text: lines.slice(0, 5).join("\n"),
      },
      {
        ...initial,
        name: "teams-west.csv",
        text: [lines[0], ...lines.slice(5)].join("\n"),
      },
    ]);
  }
  function move(i: number, delta: number) {
    const next = sources.slice();
    next.splice(i + delta, 0, ...next.splice(i, 1));
    setSources(next);
  }
  const header = sources.some((f) => f.header) || (include && !joining);
  return (
    <>
      {sources.length > 0 && (
        <div className={s.bar}>
          <SegmentedControl
            label="Merge method"
            options={["Stack rows", "Join by key"]}
            value={mode}
            onChange={choose}
          />
          {sources.length >= 2 && (
            <button
              className={ui.secondaryButton}
              onClick={() => {
                setDraft(initial);
                show(!adding);
              }}
              disabled={busy}
            >
              {adding ? "Cancel" : "+ Add files"}
            </button>
          )}
        </div>
      )}
      {(sources.length < 2 || adding) && (
        <div className={ui.panel}>
          <Import
            title={
              sources.length
                ? "Add another spreadsheet"
                : "Add two or more spreadsheets"
            }
            source={draft}
            update={setDraft}
            json={false}
            onFiles={read}
          />
          <div className={s.bottom}>
            {!sources.length && (
              <button
                className={ui.secondaryButton}
                disabled={busy}
                onClick={demo}
              >
                <TableIcon />
                Try sample data
              </button>
            )}
            {busy ? (
              <span>Reading files…</span>
            ) : draft.text.trim() ? (
              <button
                className={s.main}
                onClick={() =>
                  append([
                    {
                      ...draft,
                      name: "Pasted " + (sources.length + 1) + ".csv",
                    },
                  ])
                }
              >
                Add pasted data
              </button>
            ) : (
              <span className={s.note}>
                Select multiple files together or add them one at a time.
              </span>
            )}
          </div>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {sources.length > 0 && (
        <div className={b.layout}>
          <aside className={ui.panel}>
            <div className={s.stack}>
              <h2 className={ui.heading}>Source files ({sources.length})</h2>
              {sources.map((source, i) => (
                <div className={b.entry} key={i}>
                  <strong>{source.name}</strong>
                  <div className={s.bar}>
                    <span className={s.note}>
                      {parsed[i].data?.rows.length ?? 0} rows ·{" "}
                      {parsed[i].data?.headers.length ?? 0} columns
                    </span>
                    <div className={ui.actions}>
                      <button
                        aria-label={"Move " + source.name + " up"}
                        disabled={!i}
                        onClick={() => move(i, -1)}
                      >
                        ↑
                      </button>
                      <button
                        aria-label={"Move " + source.name + " down"}
                        disabled={i === sources.length - 1}
                        onClick={() => move(i, 1)}
                      >
                        ↓
                      </button>
                      <button
                        onClick={() =>
                          setSources(sources.filter((_, j) => j !== i))
                        }
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  <Delimiter
                    auto
                    value={source.delimiter}
                    set={(delimiter) =>
                      setSources(
                        sources.map((v, j) =>
                          j === i ? { ...v, delimiter } : v,
                        ),
                      )
                    }
                  />
                  <Check
                    label="First row contains headers"
                    value={source.header}
                    set={(header) =>
                      setSources(
                        sources.map((v, j) => (j === i ? { ...v, header } : v)),
                      )
                    }
                  />
                  {parsed[i].error && <p role="alert">{parsed[i].error}</p>}
                </div>
              ))}
            </div>
          </aside>
          <div className={s.stack}>
            <div className={ui.panel}>
              <div className={s.stack}>
                {joining ? (
                  <div className={s.bar}>
                    <label className={ui.inline}>
                      Match by
                      <select
                        className={ui.select}
                        value={active ?? ""}
                        onChange={(e) => setKey(e.target.value)}
                      >
                        {common.map((h, i) => (
                          <option key={i}>{h}</option>
                        ))}
                      </select>
                    </label>
                    <SegmentedControl
                      label="Keep records"
                      value={join}
                      options={["All keys", "First file", "Matches only"]}
                      onChange={(v) => setJoin(v as JoinMode)}
                    />
                  </div>
                ) : (
                  <Check
                    label="Include source file column"
                    value={include}
                    set={setInclude}
                  />
                )}
                <p className={s.note}>
                  {joining
                    ? "Each file needs unique, nonempty keys. Repeated column names get numbered suffixes."
                    : "Rows follow file order. Columns match by name and missing values stay blank."}
                </p>
              </div>
            </div>
            {sources.length >= 2 && result.error && (
              <p role="alert">{result.error}</p>
            )}
            {result.data && (
              <>
                <div className={s.bar}>
                  <h2 className={ui.heading}>Merged preview</h2>
                  <Delimiter value={delimiter} set={setDelimiter} />
                  <Save
                    transfer={{ delimiter, header }}
                    name={delimiter === "\t" ? "merged.tsv" : "merged.csv"}
                    get={() => csv(result.data!, delimiter, header)}
                  />
                </div>
                <Preview sheet={result.data} />
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
