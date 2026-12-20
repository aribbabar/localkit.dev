import { ArrowUpIcon } from "@phosphor-icons/react/dist/ssr/ArrowUp";
import { ArrowDownIcon } from "@phosphor-icons/react/dist/ssr/ArrowDown";
import { useMemo, useRef, useState } from "react";
import {
  foldRows,
  unifiedRows,
  type Comparison,
  type DisplayRow,
  type Line,
} from "../../lib/text-diff";
import type { Display } from "./DiffSettings";
import s from "./TextDiff.module.css";

function content(line: Line) {
  if (!line.text)
    return (
      <span className={s.blank} aria-label="Empty line">
        ↵
      </span>
    );
  if (!line.ranges) return line.text;
  const parts = [];
  let pos = 0;
  for (const [start, end] of line.ranges) {
    parts.push(
      line.text.slice(pos, start),
      <mark key={start}>{line.text.slice(start, end)}</mark>,
    );
    pos = end;
  }
  return (
    <>
      {parts}
      {line.text.slice(pos)}
    </>
  );
}

function Cell({
  line,
  side,
  changed,
  otherNumber,
  unified,
}: {
  line?: Line;
  side: "left" | "right";
  changed: boolean;
  otherNumber?: number;
  unified: boolean;
}) {
  const old = side === "left";
  return (
    <div
      className={s.cell}
      data-kind={
        !line ? "spacer" : changed ? (old ? "removed" : "added") : "same"
      }
    >
      <span className={s.number}>
        {unified && !old ? otherNumber : line?.number}
      </span>
      {unified && (
        <span className={s.number}>{old ? otherNumber : line?.number}</span>
      )}
      <span className={s.sign}>{changed && line ? (old ? "−" : "+") : ""}</span>
      <code>{line && content(line)}</code>
    </div>
  );
}

export default function DiffResults({
  result,
  display,
  unified,
}: {
  result: Comparison;
  display: Display;
  unified: boolean;
}) {
  const [expanded, setExpanded] = useState(new Set<number>());
  const [active, setActive] = useState(-1);
  const [page, setPage] = useState(0);
  const host = useRef<HTMLDivElement>(null);
  const rows = useMemo(() => {
    const visible =
      display.context === "All lines"
        ? result.rows
        : foldRows(
            result.rows,
            display.context === "Differences only" ? 0 : 2,
            expanded,
          );
    return unified ? unifiedRows(visible) : visible;
  }, [display.context, result, expanded, unified]);
  const pageSize = 400;
  const last = Math.max(0, Math.ceil(rows.length / pageSize) - 1);
  const current = Math.min(page, last);
  const slice = rows.slice(current * pageSize, (current + 1) * pageSize);
  function go(direction: number) {
    const index =
      active < 0
        ? direction > 0
          ? 0
          : result.count - 1
        : (active + direction + result.count) % result.count;
    setActive(index);
    setPage(
      Math.floor(
        rows.findIndex((row) => !("hidden" in row) && row.change === index) /
          pageSize,
      ),
    );
    requestAnimationFrame(() => {
      host.current
        ?.querySelectorAll<HTMLElement>("[data-scroll]")
        .forEach((box) => {
          const row = box.querySelector<HTMLElement>('[data-selected="true"]');
          if (row) box.scrollTop = row.offsetTop - box.clientHeight / 3;
        });
    });
  }
  function render(row: DisplayRow, i: number, side?: "left" | "right") {
    if ("hidden" in row)
      return (
        <button
          key={i}
          className={s.fold}
          onClick={() => setExpanded(new Set(expanded).add(row.start))}
        >
          Show {row.hidden} unchanged {row.hidden === 1 ? "line" : "lines"}
        </button>
      );
    const changed = row.change !== undefined;
    return (
      <div
        key={i}
        className={s.row}
        data-selected={row.change === active}
        data-change={row.change}
      >
        {unified ? (
          <Cell
            unified
            line={row.right ?? row.left}
            side={row.right ? "right" : "left"}
            changed={changed}
            otherNumber={row.right ? row.left?.number : undefined}
          />
        ) : (
          <>
            {side !== "right" && (
              <Cell
                line={row.left}
                side="left"
                changed={changed}
                unified={false}
              />
            )}
            {side !== "left" && (
              <Cell
                line={row.right}
                side="right"
                changed={changed}
                unified={false}
              />
            )}
          </>
        )}
      </div>
    );
  }
  return (
    <div
      className={s.panel}
      ref={host}
      data-highlight={display.highlight}
      data-wrap={display.wrap}
    >
      <div className={s.stats}>
        <strong aria-live="polite">
          {result.count
            ? result.count + (result.count === 1 ? " change" : " changes")
            : "No differences"}
        </strong>
        {result.count > 0 && (
          <>
            <span className={s.green}>+{result.added} added</span>
            <span className={s.red}>−{result.removed} removed</span>
            <div className={s.navigate}>
              {active >= 0 && (
                <span>
                  {active + 1} / {result.count}
                </span>
              )}
              <button aria-label="Previous change" onClick={() => go(-1)}>
                <ArrowUpIcon />
              </button>
              <button aria-label="Next change" onClick={() => go(1)}>
                <ArrowDownIcon />
              </button>
            </div>
          </>
        )}
      </div>
      {!unified && !display.sync ? (
        <div className={s.split}>
          {(["left", "right"] as const).map((side) => (
            <div className={s.scroll} tabIndex={0} key={side} data-scroll>
              {slice.map((row, i) => render(row, i, side))}
            </div>
          ))}
        </div>
      ) : (
        <div className={s.scroll} tabIndex={0} data-scroll>
          {slice.map((row, i) => render(row, i))}
        </div>
      )}
      {last > 0 && (
        <div className={s.stats}>
          Page {current + 1} of {last + 1}
          <button disabled={!current} onClick={() => setPage(current - 1)}>
            Previous page
          </button>
          <button
            disabled={current === last}
            onClick={() => setPage(current + 1)}
          >
            Next page
          </button>
        </div>
      )}
    </div>
  );
}
