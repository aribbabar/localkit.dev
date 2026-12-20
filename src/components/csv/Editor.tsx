import ui from "../ui/Shared.module.css";
import s from "./CsvApp.module.css";
import { useMemo, useRef, useState } from "react";

import { TrashIcon } from "@phosphor-icons/react/dist/ssr/Trash";
import { csv, type Sheet } from "../../lib/csv";
import { Grid, Save, PAGE_SIZE, type SheetProps } from "./Workspace";
export default function Editor({
  sheet,
  header,
  onChange,
}: SheetProps & { onChange: (sheet: Sheet) => void }) {
  const [active, focus] = useState("");
  const pagination = useState(0);
  const grid = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState(sheet);
  const [history, setHistory] = useState<Sheet[]>([]);
  const [query, search] = useState(""),
    [column, choose] = useState(-1);
  function update(next: Sheet) {
    setHistory([...history.slice(-19), doc]);
    setDoc(next);
    onChange(next);
  }
  const [order, sort] = useState({ index: -1, dir: 1 });
  const rows = useMemo(() => {
    const needle = query.toLowerCase();
    const filtered = doc.rows
      .map((row, i) => ({ row, i }))
      .filter(
        ({ row }) =>
          !query ||
          row.some(
            (v, i) =>
              (column === -1 || column === i) &&
              v.toLowerCase().includes(needle),
          ),
      );
    if (order.index >= 0) {
      const collator = new Intl.Collator(undefined, { numeric: true });
      filtered.sort(
        (a, b) =>
          order.dir * collator.compare(a.row[order.index], b.row[order.index]),
      );
    }
    return filtered;
  }, [doc, query, column, order]);
  const exported = () =>
    csv({ ...doc, rows: rows.map((r) => r.row) }, ",", header);
  function cell(value: string, i: number, j: number, visible = -1) {
    return (
      <textarea
        key={JSON.stringify([i, j, value])}
        rows={1}
        aria-label={
          i < 0 ? "Header " + (j + 1) : "Row " + (i + 1) + ", " + doc.headers[j]
        }
        data-row={visible}
        data-column={j}
        onFocus={() =>
          focus(
            visible < 0
              ? "Header · " + (j + 1)
              : "Row " + (visible + 1) + " · " + doc.headers[j],
          )
        }
        defaultValue={value}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          const input = e.currentTarget;
          const horizontal =
            e.key === "ArrowLeft" && input.selectionStart === 0
              ? -1
              : e.key === "ArrowRight" &&
                  input.selectionEnd === input.value.length
                ? 1
                : 0;
          const vertical =
            e.key === "ArrowDown" || e.key === "Enter"
              ? 1
              : e.key === "ArrowUp"
                ? -1
                : 0;
          if (visible >= 0 && !e.shiftKey && (horizontal || vertical)) {
            const target = visible + vertical;
            if (
              target >= 0 &&
              target < rows.length &&
              j + horizontal >= 0 &&
              j + horizontal < doc.headers.length
            ) {
              e.preventDefault();
              input.blur();
              pagination[1](Math.floor(target / PAGE_SIZE));
              requestAnimationFrame(() =>
                grid.current
                  ?.querySelector<HTMLTextAreaElement>(
                    '[data-row="' +
                      target +
                      '"][data-column="' +
                      (j + horizontal) +
                      '"]',
                  )
                  ?.focus(),
              );
              return;
            }
          }
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            input.blur();
          }
          if (e.key === "Escape") {
            e.currentTarget.value = value;
            e.currentTarget.blur();
          }
        }}
        onBlur={(e) => {
          const v = e.target.value;
          if (v === value) return;
          const replace = (row: string[]) =>
            row.map((x, k) => (k === j ? v : x));
          update(
            i < 0
              ? { ...doc, headers: replace(doc.headers) }
              : {
                  ...doc,
                  rows: doc.rows.map((row, k) =>
                    k === i ? replace(row) : row,
                  ),
                },
          );
        }}
      />
    );
  }
  return (
    <div className={s.stack}>
      <div className={`${ui.panel} ${s.tools}`}>
        <input
          className={ui.input}
          type="search"
          placeholder="Search rows…"
          value={query}
          onChange={(e) => {
            pagination[1](0);
            search(e.target.value);
          }}
        />
        <select
          className={ui.select}
          aria-label="Search column"
          value={column}
          onChange={(e) => {
            pagination[1](0);
            choose(Number(e.target.value));
          }}
        >
          <option value={-1}>All columns</option>
          {doc.headers.map((h, i) => (
            <option key={i} value={i}>
              {h}
            </option>
          ))}
        </select>
        <span className={s.note}>
          Showing {rows.length} of {doc.rows.length} rows
        </span>
        <button
          className={s.link}
          disabled={!history.length}
          onClick={() => {
            const previous = history.at(-1)!;
            if (order.index >= previous.headers.length)
              sort({ index: -1, dir: 1 });
            if (column >= previous.headers.length) choose(-1);
            setDoc(previous);
            onChange(previous);
            setHistory(history.slice(0, -1));
          }}
        >
          Undo ({history.length})
        </button>
        <button
          className={ui.secondaryButton}
          onClick={() => {
            pagination[1](0);
            search("");
            sort({ index: -1, dir: 1 });
            update({ ...doc, rows: [doc.headers.map(() => ""), ...doc.rows] });
          }}
        >
          + Row
        </button>
        <button
          className={ui.secondaryButton}
          onClick={() =>
            update({
              headers: [...doc.headers, "Column " + (doc.headers.length + 1)],
              rows: doc.rows.map((row) => [...row, ""]),
            })
          }
        >
          + Column
        </button>
        <Save
          name="edited.csv"
          transfer={{ delimiter: ",", header }}
          get={exported}
        />
      </div>
      <div ref={grid} className={s.editor}>
        <Grid
          pagination={pagination}
          footer={
            <>
              <span>{active || "Select a cell to edit"}</span>
              <span>{doc.rows.length.toLocaleString()} total rows</span>
            </>
          }
          headers={doc.headers}
          count={rows.length}
          edit={(j) => (
            <div className={ui.inline}>
              {header ? cell(doc.headers[j], -1, j) : doc.headers[j]}
              <button
                aria-label={"Sort by " + doc.headers[j]}
                onClick={() =>
                  sort({ index: j, dir: order.index === j ? -order.dir : 1 })
                }
              >
                {order.index === j ? (order.dir === 1 ? "↑" : "↓") : "↕"}
              </button>
            </div>
          )}
          render={(n) => {
            const { row, i } = rows[n];
            return (
              <>
                {row.map((v, j) => (
                  <td key={j}>{cell(v, i, j, n)}</td>
                ))}
                <td>
                  <button
                    aria-label={"Delete row " + (n + 1)}
                    onClick={() =>
                      update({
                        ...doc,
                        rows: doc.rows.filter((_, k) => k !== i),
                      })
                    }
                  >
                    <TrashIcon size={16} />
                  </button>
                </td>
              </>
            );
          }}
        />
      </div>
      <p className={s.note}>
        Use arrow keys to navigate. Enter saves, Shift + Enter inserts a line
        break and Esc cancels. Download includes the filtered rows in the
        current order.
      </p>
    </div>
  );
}
