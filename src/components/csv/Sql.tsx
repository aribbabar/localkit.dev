import styles from "./Insights.module.css";
import { useMemo, useState } from "react";
import { dialects, toSql, type Dialect } from "../../lib/csv-sql";
import { attempt, Check, Save, type SheetProps } from "./Workspace";
import SegmentedControl from "../ui/SegmentedControl";
import ui from "../ui/Shared.module.css";
import s from "./CsvApp.module.css";

export default function Sql({ sheet }: SheetProps) {
  const [dialect, setDialect] = useState<Dialect>("PostgreSQL");
  const [table, setTable] = useState("records");
  const [create, setCreate] = useState(true);
  const [nulls, setNulls] = useState(true);
  const [infer, setInfer] = useState(true);
  const [message, setMessage] = useState("");
  const { data, error } = useMemo(
    () => attempt(() => toSql(sheet, { dialect, table, create, nulls, infer })),
    [sheet, dialect, table, create, nulls, infer],
  );
  const limit = 20000;
  return (
    <>
      <div className={ui.panel}>
        <div className={s.bar}>
          <SegmentedControl
            label="Database"
            options={dialects}
            value={dialect}
            onChange={(v) => setDialect(v as Dialect)}
          />
          <label className={s.file + " " + styles.tableName}>
            <span>Table name</span>
            <input
              className={ui.input}
              value={table}
              onChange={(e) => setTable(e.target.value)}
            />
          </label>
        </div>
        <div className={s.columnFilters}>
          <Check label="Include CREATE TABLE" value={create} set={setCreate} />
          <Check label="Detect numbers" value={infer} set={setInfer} />
          <Check label="Empty cells as NULL" value={nulls} set={setNulls} />
        </div>
      </div>
      {data ? (
        <>
          <div className={s.bar}>
            <h2 className={ui.heading}>SQL preview</h2>
            <div className={s.tools}>
              <button
                className={ui.secondaryButton}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(data);
                    setMessage("Copied");
                  } catch {
                    setMessage("Copy failed");
                  }
                  setTimeout(() => setMessage(""), 1800);
                }}
              >
                {message || "Copy SQL"}
              </button>
              <Save name="records.sql" get={() => data} />
            </div>
          </div>
          <div className={ui.card}>
            <div className={s.caption}>
              <h3>{dialect}</h3>
              <span>
                {sheet.rows.length} rows · {sheet.headers.length} columns
                {data.length > limit ? " · Preview truncated" : ""}
              </span>
            </div>
            <pre className={s.output + " " + styles.sqlOutput}>
              {data
                .slice(0, limit)
                .split(
                  /(CREATE TABLE|INSERT INTO|VALUES|BIGINT|NUMERIC|LONGTEXT|TEXT|NULL|DECIMAL)/g,
                )
                .map((part, i) =>
                  i % 2 ? (
                    <span key={i} data-token="key">
                      {part}
                    </span>
                  ) : (
                    part
                  ),
                )}
            </pre>
          </div>
        </>
      ) : (
        <p role="alert">{error}</p>
      )}
    </>
  );
}
