import { useState } from "react";
import type { profile } from "../../lib/csv-insights";
import OpenIn from "./OpenIn";
import type { Source } from "./Import";
import { csv } from "../../lib/csv";
import { Grid, Save } from "./Workspace";
import ui from "../ui/Shared.module.css";
import s from "./CsvApp.module.css";
import styles from "./Insights.module.css";

function Meter({ value, total }: { value: number; total: number }) {
  return (
    <div className={styles.track} aria-hidden="true">
      <div style={{ width: (total ? (100 * value) / total : 0) + "%" }} />
    </div>
  );
}
export default function Profiler({
  result,
  source,
}: {
  result: ReturnType<typeof profile>;
  source: Source;
}) {
  const { columns, duplicates, report, total } = result;
  const [selected, setSelected] = useState(() =>
    Math.max(
      0,
      columns.findIndex((c) => c.type === "Number"),
    ),
  );
  const current = columns[selected];
  const top = current.top;
  const missing = columns.reduce((sum, c) => sum + c.missing, 0);
  return (
    <>
      <div className={s.metrics}>
        {Object.entries({
          Rows: total,
          Columns: columns.length,
          "Missing cells": missing,
          "Duplicate rows": duplicates,
        }).map(([label, value]) => (
          <div className={ui.panel} key={label}>
            <span>{label}</span>
            <strong>{value.toLocaleString()}</strong>
          </div>
        ))}
      </div>
      <div className={s.bar}>
        <h2 className={ui.heading}>Column profile</h2>
        <div className={s.file}>
          <OpenIn get={() => source} />
          <Save name="profile.csv" get={() => csv(report)} />
        </div>
      </div>
      <div className={styles.profile}>
        <Grid
          summary={columns.length + " columns analyzed"}
          headers={["Column", "Type", "Distinct", "Missing", "Filled"]}
          count={columns.length}
          render={(i) => {
            const c = columns[i];
            const filled = total - c.missing;
            return (
              <>
                <td>
                  <button
                    className={s.link}
                    aria-pressed={selected === i}
                    onClick={() => setSelected(i)}
                  >
                    {c.name || "Column " + (i + 1)}
                  </button>
                </td>
                <td>{c.type}</td>
                <td>{c.distinct}</td>
                <td>{c.missing}</td>
                <td>
                  <div className={s.file}>
                    <Meter value={filled} total={total} />
                    {total ? Math.round((filled / total) * 100) + "%" : "—"}
                  </div>
                </td>
              </>
            );
          }}
        />
        <aside className={ui.panel + " " + s.stack}>
          <label className={ui.label}>
            Explore column
            <select
              className={ui.select}
              value={selected}
              onChange={(event) => setSelected(Number(event.target.value))}
            >
              {columns.map((c, i) => (
                <option value={i} key={i}>
                  {c.name || "Column " + (i + 1)}
                </option>
              ))}
            </select>
          </label>
          {current.stats.length > 0 && (
            <div className={styles.stats}>
              {current.stats.map((value, i) => (
                <div key={i}>
                  <span className={s.note}>
                    {["Minimum", "Maximum", "Mean", "Median"][i]}
                  </span>
                  <strong>
                    {value.toLocaleString(undefined, {
                      maximumSignificantDigits: 5,
                    })}
                  </strong>
                </div>
              ))}
            </div>
          )}
          <h3 className={ui.heading}>Most frequent values</h3>
          {top.map(([label, count]) => (
            <div key={label}>
              <div className={s.bar}>
                <span>{label}</span>
                <strong>{count}</strong>
              </div>
              <Meter value={count} total={total - current.missing} />
            </div>
          ))}
          {!top.length && (
            <p className={s.note}>No populated cells in this column.</p>
          )}
        </aside>
      </div>
    </>
  );
}
