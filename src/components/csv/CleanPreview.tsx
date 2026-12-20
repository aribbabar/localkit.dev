import SegmentedControl from "../ui/SegmentedControl";
import { PageControls, PAGE_SIZE } from "./Workspace";
import { useRef, useState } from "react";
import type { Sheet, clean } from "../../lib/csv";
import ui from "../ui/Shared.module.css";
import s from "./CsvApp.module.css";

type Result = ReturnType<typeof clean> & { origins: number[] };
export default function CleanPreview({
  sheet,
  data,
}: {
  sheet: Sheet;
  data: Result;
}) {
  const panes = useRef<(HTMLDivElement | null)[]>([]);
  const [page, setPage] = useState(0);
  const [view, setView] = useState("Compare");
  const start = page * PAGE_SIZE;
  function move(next: number) {
    setPage(next);
    panes.current.forEach((el) => el?.scrollTo(0, 0));
  }
  const { alignment, result, origins } = data;
  const destinations = new Map(origins.map((source, index) => [source, index]));
  function pane(after: boolean) {
    const index = after ? 1 : 0;
    const table = after ? result : sheet;
    return (
      <section
        className={ui.card}
        hidden={view === (after ? "Original" : "Cleaned")}
      >
        <div className={s.caption}>
          <h3>{after ? "Cleaned" : "Original"}</h3>
          <span>
            {table.rows.length} rows · {table.headers.length} columns
          </span>
        </div>
        <div
          className={s.scroll}
          ref={(node) => {
            panes.current[index] = node;
          }}
          onScroll={(e) => {
            const peer = panes.current[1 - index];
            if (!peer || view !== "Compare") return;
            const { scrollTop, scrollLeft } = e.currentTarget;
            if (peer.scrollTop !== scrollTop) peer.scrollTop = scrollTop;
            if (
              !data.removed &&
              origins.every((n, i) => n === i) &&
              scrollLeft <= peer.scrollWidth - peer.clientWidth &&
              peer.scrollLeft !== scrollLeft
            )
              peer.scrollLeft = scrollLeft;
          }}
        >
          <table aria-label={after ? "Cleaned preview" : "Original preview"}>
            <thead>
              <tr>
                <th>#</th>
                {table.headers.map((name, j) => (
                  <th key={j} title={name}>
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sheet.rows.slice(start, start + PAGE_SIZE).map((source, n) => {
                const position = alignment[start + n];
                const removed = typeof position === "string";
                const row = after && !removed ? result.rows[position] : source;
                return (
                  <tr key={n} data-removed={removed || undefined}>
                    <th scope="row">
                      {after ? (removed ? "–" : position + 1) : start + n + 1}
                    </th>
                    {removed && (after || position === "Empty row") ? (
                      <td colSpan={table.headers.length}>
                        {after ? position + " removed" : position}
                      </td>
                    ) : (
                      row.map((v, j) => {
                        const dest = destinations.get(j);
                        const changed =
                          !removed &&
                          (after
                            ? source[origins[j]] !== v
                            : dest === undefined ||
                              result.rows[position][dest] !== v);
                        return (
                          <td
                            key={j}
                            title={v}
                            data-edit={
                              changed ? (after ? "after" : "before") : undefined
                            }
                          >
                            {v.replace(/\r\n?|\n/g, " ↵ ")}
                          </td>
                        );
                      })
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    );
  }
  return (
    <>
      <div className={s.metrics} aria-live="polite">
        {[
          ["Input rows", sheet.rows.length],
          ["Cleaned rows", result.rows.length],
          ["Duplicates removed", data.repeated],
          ["Cells edited", data.changed],
        ].map(([label, value]) => (
          <div className={ui.panel} key={label}>
            <span>{label}</span>
            <strong>{value.toLocaleString()}</strong>
          </div>
        ))}
      </div>
      <div className={s.bar}>
        <SegmentedControl
          label="Preview"
          options={["Compare", "Original", "Cleaned"]}
          value={view}
          onChange={(v) => {
            move(page);
            setView(v);
          }}
        />
        <span className={s.note}>
          Empty rows removed ({data.blank}) · Empty columns removed (
          {data.removed})
        </span>
      </div>
      <div className={s.previews} data-paired={view === "Compare"}>
        {pane(false)}
        {pane(true)}
      </div>
      <PageControls page={page} count={sheet.rows.length} move={move} />
    </>
  );
}
