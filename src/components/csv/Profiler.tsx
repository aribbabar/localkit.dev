import { useState, useRef } from "react";
import { statisticNames, type profile } from "../../lib/csv-insights";
import { csv } from "../../lib/csv";
import OpenIn from "./OpenIn";
import type { Source } from "./Import";
import { Save, PageControls, PAGE_SIZE } from "./Workspace";
import SegmentedControl from "../ui/SegmentedControl";
import ui from "../ui/Shared.module.css";
import s from "./CsvApp.module.css";
import p from "./Profiler.module.css";

type Result = ReturnType<typeof profile>;
type Column = Result["columns"][number];
const compact = new Intl.NumberFormat("en", {
  notation: "compact",
  maximumSignificantDigits: 2,
});
const number = (v: number) =>
  v !== 0 && Math.abs(v) < 0.001
    ? v.toExponential(2)
    : v.toLocaleString(undefined, { maximumFractionDigits: 3 });
function percent(value: number, total: number) {
  if (!total) return "—";
  const ratio = (100 * value) / total;
  if (value && ratio < 0.1) return "<0.1%";
  if (value < total && ratio > 99.9) return ">99.9%";
  return number(Math.round(ratio * 10) / 10) + "%";
}

export function profileSample() {
  const rows = Array.from({ length: 1200 }, (_, i) => {
    const x = ((i * 137) % 1201) / 1201;
    return [
      "AC-" + (10000 + i),
      i % 7 === 0
        ? ""
        : Math.round(
            12 +
              85 *
                (x + ((i * 71) % 1193) / 1193 + ((i * 43) % 1187) / 1187) **
                  1.5,
          ),
      ["Pro", "Team", "Pro", "Free", "Pro", "Team", "Free"][i % 7],
      i % 13 === 0
        ? ""
        : ["London", "Berlin", "Austin", "Lagos", "Madrid"][i % 5],
      1 + Math.floor(49 * x * x * x),
      i % 11 === 0 ? "" : 1 + Math.floor(90 * (1 - x) ** 2),
      i % 5 !== 0,
      "2026-0" + ((i % 9) + 1) + "-" + String((i % 28) + 1).padStart(2, "0"),
    ].join(",");
  });
  return [
    "Customer ID,Monthly spend,Plan,City,Seats,Days inactive,Active,Signup date",
    ...rows,
    ...rows.slice(0, 24),
  ].join("\n");
}

function Chart({ column, mini = false }: { column: Column; mini?: boolean }) {
  const [active, setActive] = useState<number | null>(null);
  const peak = Math.max(...column.bins.map((b) => b.count));
  function label(i: number) {
    const { lower, upper, count } = column.bins[i];
    const range =
      lower === upper
        ? number(lower)
        : number(lower) +
          (i === column.bins.length - 1 ? " – " : " to <") +
          number(upper);
    return range + " · " + number(count) + (count === 1 ? " value" : " values");
  }
  const bars = column.bins.map(({ count }, i) => {
    const bar = (
      <i
        style={{
          height: count ? Math.max(3, (100 * count) / peak) + "%" : "0%",
        }}
      />
    );
    if (mini) return <span key={i}>{bar}</span>;
    return (
      <button
        key={i}
        aria-label={label(i)}
        onFocus={() => setActive(i)}
        onClick={() => setActive(i)}
        onMouseEnter={() => setActive(i)}
        onBlur={() => setActive(null)}
        onMouseLeave={() => setActive(null)}
      >
        {bar}
        <small>{count < 1000 ? count : compact.format(count)}</small>
      </button>
    );
  });
  if (mini)
    return (
      <span className={p.spark} aria-hidden="true">
        {bars}
      </span>
    );
  return (
    <>
      <div className={s.bar}>
        <h3 className={ui.heading}>Distribution</h3>
        <span className={s.note}>
          {active === null
            ? column.bins.length === 1
              ? "Constant value"
              : "10 ranges"
            : label(active)}
        </span>
      </div>
      <div className={p.histogram} role="group" aria-label="Value distribution">
        {bars}
      </div>
    </>
  );
}

function Inspector({ column: c, total }: { column: Column; total: number }) {
  const filled = total - c.missing;
  return (
    <>
      <div className={s.bar}>
        <span className={p.badge}>{c.type}</span>
        <span className={s.note}>
          {number(filled)} present · {number(c.missing)} missing
        </span>
      </div>
      {c.bins.length > 0 && (
        <>
          <div>
            <Chart column={c} />
            <div className={s.bar + " " + s.note}>
              <span>{number(c.stats[0])}</span>
              <span>{number(c.stats[1])}</span>
            </div>
          </div>
          <dl className={p.stats}>
            {statisticNames.map((_, i) => (
              <div key={i}>
                <dt title={statisticNames[i]}>
                  {i === 7 ? "Std. dev." : statisticNames[i]}
                </dt>
                <dd title={String(c.stats[i])}>{number(c.stats[i])}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      {filled > 0 ? (
        <>
          <div className={s.bar}>
            <h3 className={ui.heading}>Most frequent values</h3>
            <span className={s.note}>{number(c.distinct)} distinct</span>
          </div>
          {c.distinct === filled ? (
            <p className={s.note}>Every populated value is unique.</p>
          ) : (
            c.top.map(([label, count]) => (
              <div key={label} className={p.frequency}>
                <div className={s.bar}>
                  <span>{label}</span>
                  <span>
                    {number(count)} · {percent(count, filled)}
                  </span>
                </div>
                <div className={p.track}>
                  <i style={{ width: (100 * count) / filled + "%" }} />
                </div>
              </div>
            ))
          )}
        </>
      ) : (
        <p className={s.note}>No populated cells in this column.</p>
      )}
    </>
  );
}

function Overview({ result }: { result: Result }) {
  const { total, columns, duplicates } = result;
  const cells = total * columns.length;
  const missing = columns.reduce((sum, c) => sum + c.missing, 0);
  const counts = new Map<string, number>();
  for (const c of columns) counts.set(c.type, (counts.get(c.type) ?? 0) + 1);
  return (
    <div className={p.overview}>
      <div className={ui.panel}>
        <span>Rows × columns</span>
        <strong>
          {number(total)} × {columns.length}
        </strong>
        <span>{number(cells)} cells</span>
      </div>
      <div className={ui.panel}>
        <span>Completeness</span>
        <strong className={p.good}>{percent(cells - missing, cells)}</strong>
        <span>{number(missing)} missing cells</span>
      </div>
      <div className={ui.panel}>
        <span>Duplicate rows</span>
        <strong className={duplicates ? p.warning : undefined}>
          {number(duplicates)}
        </strong>
        <span>{number(total - duplicates)} unique rows</span>
      </div>
      <div className={ui.panel}>
        <span>Column types</span>
        <div className={p.types}>
          {Array.from(counts, ([type, n]) => (
            <span className={p.badge} key={type}>
              {n} {type}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

const filters: Record<string, (c: Column) => boolean> = {
  All: () => true,
  Missing: (c) => !!c.missing,
  Numeric: (c) => c.type === "Number",
  Text: (c) => c.type === "Text",
  "Repeated IDs": (c) =>
    !!c.repeated &&
    (/(?:^|[ _-])(id|key|uuid|email)$/i.test(c.name.trim()) ||
      /[a-z](?:Id|ID|Key)$/.test(c.name.trim())),
};

export default function Profiler({
  result,
  source,
}: {
  result: Result;
  source: Source;
}) {
  const { columns, total, report } = result;
  const [selected, select] = useState(() =>
    Math.max(
      0,
      columns.findIndex((c) => c.type === "Number"),
    ),
  );
  const [query, search] = useState("");
  const [filter, choose] = useState("All");
  const [page, move] = useState(0);
  const inspector = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const names = columns.map((c, i) => c.name || "Column " + (i + 1));
  const matches = columns
    .map((c, i) => ({ ...c, index: i }))
    .filter((c) =>
      names[c.index].toLowerCase().includes(query.trim().toLowerCase()),
    );
  const filtered = matches.filter(filters[filter]);
  const start = page * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);
  const current = visible.find((c) => c.index === selected) ?? visible[0];
  function inspect(index: number) {
    select(index);
    if (window.matchMedia("(max-width: 63.99rem)").matches) {
      inspector.current?.focus({ preventScroll: true });
      inspector.current?.scrollIntoView({ block: "start" });
    }
  }
  return (
    <>
      <Overview result={result} />
      <div className={s.bar}>
        <h2 className={ui.heading}>Column profile</h2>
        <div className={s.file}>
          <OpenIn get={() => source} />
          <Save name="profile.csv" get={() => csv(report)} />
        </div>
      </div>
      <div className={p.workspace}>
        <div className={s.stack} ref={list}>
          <div className={p.filters}>
            <SegmentedControl
              label="Filter columns"
              value={filter}
              options={Object.entries(filters).map(([value, test]) => ({
                value,
                label: value + " (" + matches.filter(test).length + ")",
              }))}
              onChange={(v) => {
                choose(v);
                move(0);
              }}
            />
            <input
              type="search"
              className={ui.input}
              aria-label="Search columns"
              placeholder="Search columns…"
              value={query}
              onChange={(e) => {
                search(e.target.value);
                move(0);
              }}
            />
          </div>
          {current ? (
            <div className={ui.card}>
              <div className={p.row + " " + p.head}>
                <span>Column & type</span>
                <span>Completeness</span>
                <span>Distinct</span>
                <span>Distribution / top value</span>
              </div>
              {visible.map((c) => {
                const filled = total - c.missing;
                const repeated = filters["Repeated IDs"](c);
                return (
                  <button
                    key={c.index}
                    className={p.row}
                    aria-pressed={c.index === current.index}
                    onClick={() => inspect(c.index)}
                  >
                    <span className={p.identity}>
                      <b>{names[c.index]}</b>
                      <span className={p.badge}>{c.type}</span>
                    </span>
                    <span className={p.quality}>
                      <span className={p.track}>
                        <i
                          style={{
                            width: (total ? (100 * filled) / total : 0) + "%",
                          }}
                        />
                      </span>
                      <span
                        className={
                          c.missing ? p.warning : repeated ? p.danger : p.good
                        }
                      >
                        {c.missing
                          ? percent(c.missing, total) + " missing"
                          : !repeated
                            ? total
                              ? percent(filled, total) + " filled"
                              : "No rows"
                            : ""}
                        {repeated && (
                          <span className={p.danger}>
                            {c.missing ? " · " : ""}
                            {number(c.repeated)} repeated
                          </span>
                        )}
                      </span>
                    </span>
                    <span className={p.distinct}>
                      {number(c.distinct)}
                      <span> distinct</span>
                    </span>
                    <span className={p.preview}>
                      {c.bins.length ? (
                        <>
                          <Chart column={c} mini />
                          <span>Median {number(c.stats[3])}</span>
                        </>
                      ) : !filled ? (
                        "No values"
                      ) : c.distinct === filled ? (
                        "All unique"
                      ) : (
                        <>
                          <span title={c.top[0][0]}>{c.top[0][0]}</span>{" "}
                          {percent(c.top[0][1], filled)}
                        </>
                      )}
                    </span>
                  </button>
                );
              })}
              <div className={s.foot}>
                {filtered.length} of {columns.length} columns
                <PageControls count={filtered.length} page={page} move={move} />
              </div>
            </div>
          ) : (
            <div className={ui.panel + " " + s.bar}>
              No matching columns
              <button
                className={s.link}
                onClick={() => {
                  search("");
                  choose("All");
                  move(0);
                }}
              >
                Clear filters
              </button>
            </div>
          )}
        </div>
        {current && (
          <aside
            className={ui.panel + " " + s.stack + " " + p.inspector}
            tabIndex={-1}
            ref={inspector}
            aria-label="Column inspector"
          >
            <label className={ui.label}>
              Explore column
              <select
                className={ui.select}
                value={current.index}
                onChange={(e) => {
                  const index = Number(e.target.value);
                  select(index);
                  move(
                    Math.floor(
                      filtered.findIndex((c) => c.index === index) / PAGE_SIZE,
                    ),
                  );
                }}
              >
                {filtered.map((c) => (
                  <option key={c.index} value={c.index}>
                    {names[c.index]}
                  </option>
                ))}
              </select>
            </label>
            <Inspector key={current.index} column={current} total={total} />
            <button
              className={s.link + " " + p.back}
              onClick={() =>
                list.current
                  ?.querySelector<HTMLButtonElement>(
                    "button[aria-pressed=true]." + p.row,
                  )
                  ?.focus()
              }
            >
              Back to columns
            </button>
          </aside>
        )}
      </div>
    </>
  );
}
