import { TreeStructureIcon } from "@phosphor-icons/react/dist/ssr/TreeStructure";
import { GitDiffIcon } from "@phosphor-icons/react/dist/ssr/GitDiff";
import { TrashIcon } from "@phosphor-icons/react/dist/ssr/Trash";
import { FileTextIcon } from "@phosphor-icons/react/dist/ssr/FileText";
import { LockSimpleIcon } from "@phosphor-icons/react/dist/ssr/LockSimple";
import { useState, useMemo, useRef } from "react";
import { compareJson, type Row } from "../../lib/json-diff";
import {
  indexJson,
  getMarks,
  scrollAnchors,
  correspondingLine,
  locate,
} from "../../lib/json-locations";
import { parseJson } from "../../lib/json-utils";
import original from "../../../tests/json/original.json?raw";
import modified from "../../../tests/json/modified.json?raw";
import JsonEditor from "./JsonEditor";
import JsonTree from "./JsonTree";
import JsonDiff from "./JsonDiff";
import s from "./Json.module.css";

export default function JsonDiffViewerApp() {
  const [diff, setDiff] = useState(false);
  const [left, setLeft] = useState("");
  const [right, setRight] = useState("");
  const a = useMemo(() => parseJson(left), [left]);
  const b = useMemo(() => parseJson(right), [right]);
  const originalEditor = useRef<HTMLTextAreaElement>(null);
  const modifiedEditor = useRef<HTMLTextAreaElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const [highlight, setHighlight] = useState(true);
  const [selection, select] = useState<Row>();
  const rows = useMemo(
    () =>
      diff && a.value !== undefined && b.value !== undefined
        ? compareJson(a.value, b.value)
        : null,
    [a, b, diff],
  );
  const selected =
    selection && rows?.includes(selection) ? selection : undefined;
  const first = useMemo(
    () => (diff && a.value !== undefined ? indexJson(left) : new Map()),
    [diff, left, a],
  );
  const second = useMemo(
    () => (diff && b.value !== undefined ? indexJson(right) : new Map()),
    [diff, right, b],
  );
  const sides = useMemo(
    () =>
      [first, second].map((locations, i) => ({
        locations,
        ref: i ? modifiedEditor : originalEditor,
        marks: rows && highlight ? getMarks(rows, locations) : [],
        anchors: scrollAnchors(locations, i ? first : second),
      })),
    [rows, highlight, first, second],
  );

  // Ignore the scroll event generated when tracking the other editor.
  const tracking = useRef(new WeakMap<HTMLTextAreaElement, number>());
  function move(el: HTMLTextAreaElement, top: number, left = el.scrollLeft) {
    el.scrollTo(left, top);
    tracking.current.set(el, el.scrollTop);
  }
  function sync(i: number) {
    const el = sides[i].ref.current,
      other = sides[1 - i].ref.current;
    if (!rows || !el || !other) return;
    const expected = tracking.current.get(el);
    tracking.current.delete(el);
    if (expected === el.scrollTop) return;
    const height = parseFloat(getComputedStyle(el).lineHeight);
    const line = Math.floor(el.scrollTop / height);
    const target = correspondingLine(sides[i].anchors, line);
    move(
      other,
      el.scrollTop === 0 ? 0 : el.scrollTop + (target - line) * height,
    );
  }
  function jump(row: Row) {
    select(row);
    for (const side of sides) {
      const el = side.ref.current,
        position = locate(side.locations, row.path);
      if (!el || !position) continue;
      const style = getComputedStyle(el);
      const height = parseFloat(style.lineHeight);
      const top = position.line * height - el.clientHeight / 2 + height;
      const mark = el.parentElement?.querySelector<HTMLElement>(
        'mark[data-offset="' + position.start + '"]',
      );
      const x =
        mark?.offsetLeft ?? position.column * parseFloat(style.fontSize) * 0.6;
      move(el, top, x - el.clientWidth / 2);
    }
    const target = row.op === "add" ? modifiedEditor : originalEditor;
    (grid.current && grid.current.offsetHeight < window.innerHeight
      ? grid.current
      : target.current
    )?.scrollIntoView({ block: "nearest" });
  }
  const [notice, setNotice] = useState("");
  const timer = useRef<number>(0);
  function notify(text: string) {
    setNotice(text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setNotice(""), 3500);
  }
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      notify("Copied to clipboard");
    } catch {
      notify("Allow clipboard access to copy.");
    }
  }
  return (
    <section className={s.app} aria-label="JSON workspace">
      <div className={s.bar}>
        <div className={s.switcher}>
          <button aria-pressed={!diff} onClick={() => setDiff(false)}>
            <TreeStructureIcon /> Viewer
          </button>
          <button aria-pressed={diff} onClick={() => setDiff(true)}>
            <GitDiffIcon /> Diff
          </button>
        </div>
        <div className={s.actions}>
          {diff && (
            <label className={s.toggle}>
              <input
                type="checkbox"
                checked={highlight}
                onChange={(e) => setHighlight(e.target.checked)}
              />
              Highlight changes
            </label>
          )}
          <button
            onClick={() => {
              setLeft(original.trim());
              if (diff) setRight(modified.trim());
            }}
          >
            <FileTextIcon />
            Load example
          </button>
          <button
            disabled={!left && (!diff || !right)}
            onClick={() => {
              setLeft("");
              if (diff) setRight("");
            }}
          >
            <TrashIcon />
            Clear{diff ? " both" : ""}
          </button>
        </div>
      </div>
      <div className={s.grid} ref={grid}>
        <JsonEditor
          label={diff ? "Original" : "JSON input"}
          inputRef={originalEditor}
          marks={sides[0].marks}
          selected={selected?.path}
          sync={() => sync(0)}
          source={left}
          change={setLeft}
          result={a}
          copy={copy}
          notify={notify}
        />
        {diff ? (
          <JsonEditor
            label="Modified"
            inputRef={modifiedEditor}
            marks={sides[1].marks}
            selected={selected?.path}
            sync={() => sync(1)}
            source={right}
            change={setRight}
            result={b}
            copy={copy}
            notify={notify}
          />
        ) : (
          <JsonTree value={a.value} copy={copy} invalid={!!a.error} />
        )}
      </div>
      {diff && <JsonDiff rows={rows} selected={selected} onSelect={jump} />}
      <p className={s.note}>
        <LockSimpleIcon />
        Files stay in your browser. Up to 2 MB per file.
      </p>
      <div role="status" className={s.toast}>
        {notice}
      </div>
    </section>
  );
}
