import OpenIn from "./OpenIn";
import ui from "../ui/Shared.module.css";
import s from "./CsvApp.module.css";
import { useState, type ReactNode } from "react";
import SegmentedControl from "../ui/SegmentedControl";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import { delimiters, type Sheet } from "../../lib/csv";
import { downloadBlob } from "../../lib/files";
export type SheetProps = { sheet: Sheet; header: boolean };

export function Direction({
  json,
  onChange,
  disabled,
}: {
  json: boolean;
  onChange: () => void;
  disabled?: boolean;
}) {
  return (
    <SegmentedControl
      label="Conversion direction"
      options={["CSV to JSON", "JSON to CSV"]}
      value={json ? "JSON to CSV" : "CSV to JSON"}
      onChange={onChange}
      disabled={disabled}
    />
  );
}
export const PAGE_SIZE = 50;
export function PageControls({
  count,
  page,
  move,
}: {
  count: number;
  page: number;
  move: (page: number) => void;
}) {
  const pages = Math.ceil(count / PAGE_SIZE);
  if (pages < 2) return null;
  return (
    <div className={ui.actions}>
      <button disabled={!page} onClick={() => move(page - 1)}>
        Previous
      </button>
      Page {page + 1} of {pages}
      <button disabled={page + 1 >= pages} onClick={() => move(page + 1)}>
        Next
      </button>
    </div>
  );
}
export function Check({
  label,
  value,
  set,
}: {
  label: string;
  value: boolean;
  set: (v: boolean) => void;
}) {
  return (
    <label className={ui.checkboxLabel}>
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => set(e.target.checked)}
      />
      {label}
    </label>
  );
}
export function Delimiter({
  value,
  set,
  auto = false,
}: {
  value: string;
  set: (v: string) => void;
  auto?: boolean;
}) {
  return (
    <label className={ui.inline}>
      {auto ? "Delimiter" : "Export as"}
      <select
        className={ui.select}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        {auto && <option value="">Auto</option>}
        {delimiters.map((d, i) => (
          <option key={d} value={d}>
            {["Comma", "Semicolon", "Tab", "Pipe"][i]}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Save({
  name,
  get,
  transfer,
}: {
  name: string;
  get: () => string;
  transfer?: { delimiter: string; header: boolean };
}) {
  return (
    <>
      {transfer && <OpenIn get={() => ({ name, text: get(), ...transfer })} />}
      <button
        className={s.main}
        onClick={() =>
          downloadBlob(
            new Blob([get()], {
              type: name.endsWith("json")
                ? "application/json"
                : name.endsWith(".sql")
                  ? "text/plain;charset=utf-8"
                  : "text/csv;charset=utf-8",
            }),
            name,
          )
        }
      >
        <DownloadSimpleIcon size={16} />
        Download {name.split(".").pop()?.toUpperCase()}
      </button>
    </>
  );
}
export function attempt<T>(fn: () => T) {
  try {
    return { data: fn() };
  } catch (e) {
    return { error: (e as Error).message };
  }
}
export function Grid({
  headers,
  count,
  render,
  edit,
  status = false,
  footer,
  summary,
  pagination,
}: {
  headers: string[];
  count: number;
  render: (i: number) => ReactNode;
  edit?: (i: number) => ReactNode;
  status?: boolean;
  footer?: ReactNode;
  summary?: string;
  pagination?: [number, (n: number) => void];
}) {
  const local = useState(0);
  const [page, setPage] = pagination ?? local;
  const last = Math.max(0, Math.ceil(count / PAGE_SIZE) - 1),
    current = Math.min(page, last),
    start = current * PAGE_SIZE;
  return (
    <div className={ui.card}>
      <div className={s.scroll}>
        <table>
          <thead>
            <tr>
              <th>{status ? "Status" : "#"}</th>
              {headers.map((h, i) => (
                <th key={i}>{edit ? edit(i) : h}</th>
              ))}
              {edit && <th>Delete</th>}
            </tr>
          </thead>
          <tbody>
            {Array.from(
              { length: Math.min(count - start, PAGE_SIZE) },
              (_, i) => (
                <tr key={i + start}>
                  {!status && <th scope="row">{start + i + 1}</th>}
                  {render(start + i)}
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
      <div className={s.foot}>
        <span>
          {summary ??
            count.toLocaleString() + " rows · " + headers.length + " columns"}
        </span>
        {footer}
        <PageControls count={count} page={current} move={setPage} />
      </div>
    </div>
  );
}
export function Preview({ sheet }: { sheet: Sheet }) {
  return (
    <Grid
      headers={sheet.headers}
      count={sheet.rows.length}
      render={(i) => sheet.rows[i].map((value, j) => <td key={j}>{value}</td>)}
    />
  );
}
