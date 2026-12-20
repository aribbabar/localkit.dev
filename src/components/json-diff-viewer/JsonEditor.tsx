import { FolderOpenIcon } from "@phosphor-icons/react/dist/ssr/FolderOpen";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import { CopyIcon } from "@phosphor-icons/react/dist/ssr/Copy";
import { CheckCircleIcon } from "@phosphor-icons/react/dist/ssr/CheckCircle";
import { WarningCircleIcon } from "@phosphor-icons/react/dist/ssr/WarningCircle";
import type { Mark } from "../../lib/json-locations";
import { useRef, useMemo, type RefObject, type ReactNode } from "react";
import { maxBytes, type parseJson } from "../../lib/json-utils";
import { downloadBlob, formatSize } from "../../lib/files";
import { useFileDrop } from "../../hooks/useFileDrop";
import s from "./Json.module.css";

function syntax(source: string) {
  return source
    .split(
      /("(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)/g,
    )
    .map((part, i, parts) =>
      i % 2 ? (
        <span
          key={i}
          className={
            part.startsWith('"')
              ? /^\s*:/.test(parts[i + 1])
                ? s.key
                : s.string
              : s.literal
          }
        >
          {part}
        </span>
      ) : (
        part
      ),
    );
}
function renderSource(source: string, marks: Mark[], selected?: string) {
  const paint = source.length > 80000 ? (text: string) => text : syntax;
  if (!marks.length) return paint(source);
  const parts: ReactNode[] = [];
  let offset = 0;
  for (const mark of marks) {
    parts.push(paint(source.slice(offset, mark.start)));
    parts.push(
      <mark
        key={mark.start}
        data-offset={mark.start}
        data-change={mark.op}
        data-active={mark.path === selected}
      >
        {paint(source.slice(mark.start, mark.end))}
      </mark>,
    );
    offset = mark.end;
  }
  parts.push(paint(source.slice(offset)));
  return parts;
}
export default function JsonEditor({
  inputRef,
  marks,
  selected,
  sync,
  label,
  source,
  change,
  result,
  copy,
  notify,
}: {
  inputRef: RefObject<HTMLTextAreaElement | null>;
  marks: Mark[];
  selected?: string;
  sync: () => void;
  label: string;
  source: string;
  change: (v: string) => void;
  result: ReturnType<typeof parseJson>;
  copy: (text: string) => void;
  notify: (text: string) => void;
}) {
  const file = useRef<HTMLInputElement>(null);
  const backdrop = useRef<HTMLPreElement>(null);
  const gutter = useRef<HTMLPreElement>(null);
  const drop = useFileDrop(async ([item]) => {
    if (!item) return;
    if (item.size > maxBytes) return notify("Choose a file up to 2 MB.");
    try {
      change((await item.text()).replace(/\r\n?/g, "\n"));
    } catch {
      notify("Could not read the file.");
    }
  });
  const valid = result.value !== undefined;
  const bands = useRef<HTMLDivElement>(null);
  const highlighted = useMemo(
    () => renderSource(source, marks, selected),
    [source, marks, selected],
  );
  const indicators = useMemo(() => {
    const lines = new Map<number, Mark>();
    for (const mark of marks) {
      for (let line = mark.line; line <= mark.last; line++) {
        if (!lines.has(line) || mark.path === selected) lines.set(line, mark);
      }
    }
    return Array.from(lines, ([line, mark]) => (
      <span
        key={line}
        data-change={mark.op}
        data-active={mark.path === selected}
        style={{ top: 16 + line * 24 }}
      >
        {mark.op === "replace" ? "~" : mark.op === "add" ? "+" : "−"}
      </span>
    ));
  }, [marks, selected]);
  const lines = source.split("\n").length;
  return (
    <div
      className={s.panel}
      data-dragging={drop.isDragging}
      onDragOver={drop.handleDragOver}
      onDragLeave={drop.handleDragLeave}
      onDrop={drop.handleDrop}
    >
      <div className={s.head}>
        <strong>{label}</strong>
        <input
          hidden
          type="file"
          ref={file}
          accept=".json,.txt,application/json"
          aria-label={"Load " + label}
          onChange={drop.handleFileInputChange}
        />
        <button onClick={() => file.current?.click()}>
          <FolderOpenIcon />
          Open file
        </button>
        <button
          title={"Copy " + label}
          aria-label={"Copy " + label}
          disabled={!source}
          onClick={() => copy(source)}
        >
          <CopyIcon />
        </button>
        <button
          title={"Download " + label}
          aria-label={"Download " + label}
          disabled={!source}
          onClick={() =>
            downloadBlob(
              new Blob([source], { type: "application/json" }),
              label === "JSON input"
                ? "data.json"
                : label.toLowerCase() + ".json",
            )
          }
        >
          <DownloadSimpleIcon />
        </button>
      </div>
      <div
        className={s.editor}
        data-side={label === "Original" ? "old" : "new"}
      >
        <div ref={bands} className={s.bands} aria-hidden>
          <div style={{ height: lines * 24 + 48 }}>{indicators}</div>
        </div>
        <pre aria-hidden className={s.gutter} ref={gutter}>
          {Array.from({ length: Math.min(lines, 30000) }, (_, i) => i + 1).join(
            "\n",
          )}
        </pre>
        <pre aria-hidden className={s.highlight} ref={backdrop}>
          {highlighted}
          {"\n"}
        </pre>
        <textarea
          ref={inputRef}
          spellCheck={false}
          wrap="off"
          aria-label={label}
          aria-invalid={!!result.error}
          value={source}
          placeholder="Paste JSON or drop a file here"
          data-highlight={!!highlighted}
          onChange={(e) => change(e.target.value)}
          onScroll={(e) => {
            const el = e.currentTarget;
            backdrop.current?.scrollTo(el.scrollLeft, el.scrollTop);
            gutter.current?.scrollTo(0, el.scrollTop);
            bands.current?.scrollTo(0, el.scrollTop);
            sync();
          }}
        />
      </div>
      {result.error && (
        <div role="alert" className={s.error}>
          <WarningCircleIcon />
          {result.error}
        </div>
      )}
      <div className={s.foot}>
        {valid ? (
          <span className={s.good}>
            <CheckCircleIcon />
            Valid JSON
          </span>
        ) : (
          <span>{source ? "Invalid JSON" : "Ready"}</span>
        )}
        {source && <small>{formatSize(new Blob([source]).size)}</small>}
        <button
          disabled={!valid}
          onClick={() => change(JSON.stringify(result.value, null, 2))}
        >
          Format
        </button>
        <button
          disabled={!valid}
          onClick={() => change(JSON.stringify(result.value))}
        >
          Minify
        </button>
      </div>
    </div>
  );
}
