import { useMemo, useState } from "react";
import SegmentedControl from "../ui/SegmentedControl";
import { split, type SplitMode } from "../../lib/csv-batch";
import { attempt, Check, Delimiter, type SheetProps } from "./Workspace";
import BatchPreview from "./BatchPreview";
import ui from "../ui/Shared.module.css";
import s from "./CsvApp.module.css";
export default function Splitter({ sheet, header }: SheetProps) {
  const [mode, setMode] = useState<SplitMode>("Rows");
  const [rows, setRows] = useState(
    String(Math.min(1000, Math.ceil(sheet.rows.length / 3))),
  );
  const [size, setSize] = useState("512");
  const [column, select] = useState(() =>
    Math.max(
      0,
      sheet.headers.findIndex((_, i) => {
        const sample = sheet.rows.slice(0, 100);
        return new Set(sample.map((row) => row[i])).size < sample.length;
      }),
    ),
  );
  const [repeat, setRepeat] = useState(header);
  const [delimiter, setDelimiter] = useState(",");
  const limit = mode === "File size" ? Number(size) * 1024 : Number(rows);
  const { data, error } = useMemo(
    () => attempt(() => split(sheet, mode, limit, column, repeat, delimiter)),
    [sheet, mode, limit, column, repeat, delimiter],
  );
  return (
    <>
      <div className={`${ui.panel} ${s.tools}`}>
        <SegmentedControl
          label="Split by"
          options={["Rows", "File size", "Column"]}
          value={mode}
          onChange={(v) => setMode(v as SplitMode)}
        />
        {mode === "Column" ? (
          <label className={ui.inline}>
            Group by
            <select
              className={ui.select}
              value={column}
              onChange={(e) => select(Number(e.target.value))}
            >
              {sheet.headers.map((h, i) => (
                <option key={i} value={i}>
                  {h}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label className={ui.inline}>
            {mode === "Rows" ? "Rows per file" : "Max KB"}
            <input
              className={ui.input}
              type="number"
              min="1"
              value={mode === "Rows" ? rows : size}
              onChange={(e) =>
                (mode === "Rows" ? setRows : setSize)(e.target.value)
              }
            />
          </label>
        )}
        <Delimiter value={delimiter} set={setDelimiter} />
        {header && (
          <Check label="Repeat headers" value={repeat} set={setRepeat} />
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {data && (
        <BatchPreview
          header={repeat}
          files={data}
          key={mode + column + limit}
          archive="split-files.zip"
          title="Parts"
        />
      )}
    </>
  );
}
