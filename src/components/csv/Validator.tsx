import OpenIn from "./OpenIn";
import { useState, useMemo } from "react";
import SegmentedControl from "../ui/SegmentedControl";
import { parseRecords, csv } from "../../lib/csv";
import { validateRecords, checks, issueReport } from "../../lib/csv-validation";
import type { Source } from "./Import";
import { attempt, Grid, Save, Check, Delimiter } from "./Workspace";
import ui from "../ui/Shared.module.css";
import s from "./CsvApp.module.css";
import b from "./Batch.module.css";

export default function Validator({
  source,
  update,
}: {
  source: Source;
  update: (s: Source) => void;
}) {
  const [options, set] = useState(checks);
  const [filter, choose] = useState("All");
  const [query, search] = useState("");
  const { data, error } = useMemo(
    () => attempt(() => parseRecords(source.text, source.delimiter)),
    [source],
  );
  const issues = useMemo(
    () => (data ? validateRecords(data, source.header, options) : []),
    [data, source.header, options],
  );
  const errors = issues.filter((i) => i.severity === "Error").length;
  const warnings = issues.length - errors;
  const filtered = issues.filter(
    (i) =>
      (filter === "All" || filter === i.severity) &&
      (!query ||
        Object.values(i).join(" ").toLowerCase().includes(query.toLowerCase())),
  );
  const report = issueReport(filtered);
  const names =
    data?.rows[0]?.map((name, i) =>
      source.header && name ? name : "Column " + (i + 1),
    ) ?? [];
  return (
    <>
      <div className={`${ui.panel} ${s.tools}`}>
        <Delimiter
          auto
          value={source.delimiter}
          set={(delimiter) => {
            update({ ...source, delimiter });
            set({ ...options, key: -1 });
          }}
        />
        <Check
          label="Missing values"
          value={options.empty}
          set={(empty) => set({ ...options, empty })}
        />
        <Check
          label="Duplicate rows"
          value={options.duplicates}
          set={(duplicates) => set({ ...options, duplicates })}
        />
        <Check
          label="Inconsistent types"
          value={options.types}
          set={(types) => set({ ...options, types })}
        />
        <label className={ui.inline}>
          Unique key
          <select
            className={ui.select}
            value={options.key}
            onChange={(e) => set({ ...options, key: Number(e.target.value) })}
          >
            <option value={-1}>None</option>
            {names.map((name, i) => (
              <option key={i} value={i}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      {data && (
        <>
          <div className={s.metrics} aria-live="polite">
            {[
              ["Records checked", data.rows.length - Number(source.header)],
              ["Fields expected", names.length],
              ["Errors", errors],
              ["Warnings", warnings],
            ].map(([label, v]) => (
              <div key={label} className={ui.panel}>
                <span>{label}</span>
                <strong>{v}</strong>
              </div>
            ))}
          </div>
          <div className={s.bar}>
            <SegmentedControl
              label="Severity"
              value={filter}
              onChange={choose}
              options={[
                { label: "All issues", value: "All" },
                { label: "Errors", value: "Error" },
                { label: "Warnings", value: "Warning" },
              ]}
            />
            <input
              className={ui.input}
              type="search"
              value={query}
              placeholder="Search issues…"
              onChange={(e) => search(e.target.value)}
            />
            <OpenIn get={() => source} />
            <Save
              name="validation-report.csv"
              get={() => csv(issueReport(issues))}
            />
          </div>
          {filtered.length ? (
            <Grid
              key={filter + query}
              headers={report.headers}
              count={filtered.length}
              render={(i) =>
                report.rows[i].map((v, j) => (
                  <td key={j}>
                    {j === 0 ? (
                      <span
                        className={
                          s.pill + " " + (v === "Error" ? b.errors : b.warnings)
                        }
                      >
                        {v}
                      </span>
                    ) : (
                      v
                    )}
                  </td>
                ))
              }
            />
          ) : (
            <p className={ui.panel}>
              {issues.length
                ? "No matching issues."
                : "No issues found with these checks."}
            </p>
          )}
          <p className={s.note}>
            Record numbers include the header when present. Type warnings use
            the most common value type in a column. The downloaded report
            includes all issues.
          </p>
        </>
      )}
    </>
  );
}
