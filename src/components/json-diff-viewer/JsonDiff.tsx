import { ArrowUpIcon } from "@phosphor-icons/react/dist/ssr/ArrowUp";
import { ArrowDownIcon } from "@phosphor-icons/react/dist/ssr/ArrowDown";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import { useState, useRef } from "react";
import { type Row, jsonPatch } from "../../lib/json-diff";
import { downloadBlob } from "../../lib/files";
import s from "./Json.module.css";

const labels = {
  add: "Added",
  remove: "Removed",
  replace: "Changed",
  same: "Unchanged",
};
export default function JsonDiff({
  rows,
  selected,
  onSelect,
}: {
  rows: Row[] | null;
  selected?: Row;
  onSelect: (row: Row) => void;
}) {
  const [show, setShow] = useState(false);
  const [page, setPage] = useState(0);
  const results = useRef<HTMLDivElement>(null);
  if (!rows)
    return (
      <p className={s.note}>
        Enter valid JSON on both sides to compare. Object key order is ignored.
        Array order matters.
      </p>
    );
  const changes = rows.filter((row) => row.op !== "same");
  const visible = show ? rows : changes;
  const pageSize = 100;
  const lastPage = Math.max(0, Math.ceil(visible.length / pageSize) - 1);
  const current = Math.min(page, lastPage);
  const start = current * pageSize;
  const index = selected ? changes.indexOf(selected) : -1;
  function jump(step: number) {
    const next =
      index < 0
        ? step > 0
          ? 0
          : changes.length - 1
        : (index + step + changes.length) % changes.length;
    onSelect(changes[next]);
    setPage(Math.floor(visible.indexOf(changes[next]) / pageSize));
    requestAnimationFrame(() => {
      const box = results.current,
        active = box?.querySelector<HTMLElement>('[aria-current="true"]');
      if (box && active)
        box.scrollTop = active.offsetTop - box.clientHeight / 2;
    });
  }
  return (
    <div className={s.panel}>
      <div className={s.head}>
        <strong aria-live="polite">
          {changes.length
            ? changes.length + (changes.length === 1 ? " change" : " changes")
            : "No differences"}
        </strong>
        {(["add", "remove", "replace"] as const).map((op) => (
          <span key={op} data-op={op}>
            {changes.filter((c) => c.op === op).length}{" "}
            {labels[op].toLowerCase()}
          </span>
        ))}
        <label>
          <input
            type="checkbox"
            checked={show}
            onChange={(e) => setShow(e.target.checked)}
          />{" "}
          Show unchanged
        </label>
        <div className={s.actions}>
          {index >= 0 && (
            <span>
              {index + 1} / {changes.length}
            </span>
          )}
          <button
            disabled={!changes.length}
            aria-label="Previous change"
            onClick={() => jump(-1)}
          >
            <ArrowUpIcon />
          </button>
          <button
            disabled={!changes.length}
            aria-label="Next change"
            onClick={() => jump(1)}
          >
            <ArrowDownIcon />
          </button>
          <button
            disabled={!changes.length}
            onClick={() =>
              downloadBlob(
                new Blob([JSON.stringify(jsonPatch(changes), null, 2)], {
                  type: "application/json-patch+json",
                }),
                "changes.json",
              )
            }
          >
            <DownloadSimpleIcon />
            Export patch
          </button>
        </div>
      </div>
      <div className={s.results} ref={results}>
        {visible.length > 0 && (
          <div className={s.columns}>
            <span>Change</span>
            <span>Path</span>
            <span>Original</span>
            <span>Modified</span>
          </div>
        )}
        {visible.slice(start, start + pageSize).map((row) => (
          <button
            type="button"
            onClick={() => onSelect(row)}
            key={row.path}
            className={s.result}
            aria-current={row === selected}
            data-op={row.op}
          >
            <b>{labels[row.op]}</b>
            <code>{row.path || "$"}</code>
            <code data-label="Original">
              <span>{JSON.stringify(row.before) ?? "—"}</span>
            </code>
            <code data-label="Modified">
              {JSON.stringify(row.after) ?? "—"}
            </code>
          </button>
        ))}
      </div>
      {lastPage > 0 && (
        <div className={s.foot}>
          Page {current + 1} of {lastPage + 1}
          <button disabled={!current} onClick={() => setPage(current - 1)}>
            Previous page
          </button>
          <button
            disabled={current === lastPage}
            onClick={() => setPage(current + 1)}
          >
            Next page
          </button>
        </div>
      )}
    </div>
  );
}
