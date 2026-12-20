import ui from "../ui/Shared.module.css";
import s from "./CsvApp.module.css";
import SegmentedControl from "../ui/SegmentedControl";
import { useState, useMemo } from "react";
import {
  compare,
  csv,
  differences,
  type Sheet,
  type Change,
} from "../../lib/csv";
import { Check, Grid, Save, attempt } from "./Workspace";
export default function Diff({
  a,
  b,
  names,
  replace,
}: {
  a: Sheet;
  b: Sheet;
  names: string[];
  replace: (side: number) => void;
}) {
  const common = a.headers.filter((h) => b.headers.includes(h));
  const [key, match] = useState(
    () =>
      common.find(
        (h) =>
          /^(id|sku|email)$/i.test(h) &&
          [a, b].every((sheet) => {
            const values = sheet.rows.map(
              (row) => row[sheet.headers.indexOf(h)],
            );
            return (
              values.every((v) => v.trim()) &&
              new Set(values).size === values.length
            );
          }),
      ) ?? "",
  );
  const [trim, setTrim] = useState(false),
    [fold, setFold] = useState(false);
  const [ignore, skip] = useState<string[]>([]);
  const [filter, select] = useState("All");
  const { data, error } = useMemo(
    () => attempt(() => compare(a, b, key, trim, fold, ignore)),
    [a, b, key, trim, fold, ignore],
  );
  const [query, search] = useState("");
  const matches =
    data?.changes.filter(
      (c) =>
        !query ||
        [c.before, c.after].some((row) =>
          row?.some((v) => v.toLowerCase().includes(query.toLowerCase())),
        ),
    ) ?? [];
  const list = matches.filter(
    (c) =>
      filter === "All" ||
      (filter === "Changes" ? c.status !== "Unchanged" : c.status === filter),
  );
  function file(side: number) {
    const sheet = side === 0 ? a : b;
    return (
      <div className={`${ui.panel} ${s.fileBox}`}>
        <div>
          <span className={s.note}>
            {side === 0 ? "Original" : "Updated"} · {sheet.rows.length} rows ·{" "}
            {sheet.headers.length} columns
          </span>
          <strong>{names[side] || "Pasted data"}</strong>
        </div>
        <button
          className={s.link}
          aria-label={side === 0 ? "Change original" : "Change updated"}
          onClick={() => replace(side)}
        >
          Change
        </button>
      </div>
    );
  }
  function row(c: Change) {
    return (
      <>
        <th scope="row" data-status={c.status}>
          <span className={s.pill}>{c.status}</span>
        </th>
        {(c.after ?? c.before!).map((v, i) => (
          <td key={i}>
            {c.changed[i] ? (
              <>
                <del>{c.before![i] || "∅"}</del> → <ins>{v || "∅"}</ins>
              </>
            ) : (
              v
            )}
          </td>
        ))}
      </>
    );
  }
  return (
    <div className={s.stack}>
      <div className={ui.panel}>
        <div className={s.match}>
          {file(0)}
          <label className={ui.label}>
            Match by
            <select
              className={ui.select}
              value={key}
              onChange={(e) => {
                match(e.target.value);
                skip(ignore.filter((h) => h !== e.target.value));
              }}
            >
              <option value="">Row number</option>
              {common.map((h, i) => (
                <option key={i}>{h}</option>
              ))}
            </select>
          </label>
          {file(1)}
        </div>
        <div
          className={s.columnFilters}
          role="group"
          aria-label="Ignore columns"
        >
          <Check label="Trim whitespace" value={trim} set={setTrim} />
          <Check label="Ignore case" value={fold} set={setFold} />
          <h2 className={ui.heading}>Ignore columns ({ignore.length})</h2>
          {[...new Set([...a.headers, ...b.headers])]
            .filter((h) => h !== key)
            .map((h) => (
              <Check
                key={h}
                label={h}
                value={ignore.includes(h)}
                set={(v) =>
                  skip(v ? [...ignore, h] : ignore.filter((x) => x !== h))
                }
              />
            ))}
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      {data && (
        <>
          <div className={`${s.bar} ${s.filters}`}>
            <SegmentedControl
              label="Filter differences"
              value={filter}
              onChange={select}
              options={[
                "All",
                "Changes",
                "Modified",
                "Added",
                "Removed",
                "Unchanged",
              ].map((value) => ({
                value,
                label:
                  value +
                  " " +
                  (value === "All"
                    ? matches.length
                    : matches.filter((c) =>
                        value === "Changes"
                          ? c.status !== "Unchanged"
                          : c.status === value,
                      ).length),
                ariaLabel:
                  value === "Changes" ? "Show changes only" : undefined,
              }))}
            />
            <input
              className={ui.input}
              type="search"
              placeholder="Search both files…"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <Save
              name="differences.csv"
              get={() => csv(differences(data.headers, data.changes))}
            />
          </div>
          <Grid
            key={filter + query}
            status
            headers={data.headers}
            count={list.length}
            render={(i) => row(list[i])}
          />
          <p className={s.note}>
            The CSV includes all differences with before and after values.
            Unchanged rows are excluded.
          </p>
        </>
      )}
    </div>
  );
}
