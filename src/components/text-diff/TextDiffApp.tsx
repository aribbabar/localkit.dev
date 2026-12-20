import { ColumnsIcon } from "@phosphor-icons/react/dist/ssr/Columns";
import { RowsIcon } from "@phosphor-icons/react/dist/ssr/Rows";
import { ArrowsLeftRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowsLeftRight";
import { TrashIcon } from "@phosphor-icons/react/dist/ssr/Trash";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import { FileTextIcon } from "@phosphor-icons/react/dist/ssr/FileText";
import { LockSimpleIcon } from "@phosphor-icons/react/dist/ssr/LockSimple";
import { CaretUpIcon } from "@phosphor-icons/react/dist/ssr/CaretUp";
import { CaretDownIcon } from "@phosphor-icons/react/dist/ssr/CaretDown";
import { useEffect, useState, useRef } from "react";
import { defaults, maxBytes, type Comparison } from "../../lib/text-diff";
import { downloadBlob } from "../../lib/files";
import exampleLeft from "./original.txt?raw";
import exampleRight from "./modified.txt?raw";
import DiffEditor from "./DiffEditor";
import DiffSettings, { initialDisplay, type Display } from "./DiffSettings";
import DiffResults from "./DiffResults";
import s from "./TextDiff.module.css";

export default function TextDiffApp() {
  const [original, setOriginal] = useState("");
  const [modified, setModified] = useState("");
  const [options, setOptions] = useState(defaults);
  const [display, setDisplay] = useState(initialDisplay);
  const [unified, setUnified] = useState(false);
  const [editing, setEditing] = useState(true);
  const [state, setState] = useState<{
    result?: Comparison;
    error?: string;
    id?: number;
  }>({});
  const [notice, setNotice] = useState("");
  const timer = useRef(0);
  const revision = useRef(0);
  const empty = !original && !modified;
  const { result, error } = state;
  const filters = [
    options.ignoreCase && "case",
    options.ignoreWhitespace && "whitespace",
    options.ignoreBlank && "blank lines",
  ].filter(Boolean);
  function notify(text: string) {
    setNotice(text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setNotice(""), 3500);
  }
  useEffect(() => {
    setState({});
    if (!original && !modified) return;
    if ([original, modified].some((text) => new Blob([text]).size > maxBytes)) {
      setState({ error: "Compare up to 2 MB per input." });
      return;
    }
    const id = ++revision.current;
    let worker: Worker | undefined;
    const timeout = window.setTimeout(() => {
      worker = new Worker(new URL("./text-diff.worker.ts", import.meta.url), {
        type: "module",
      });
      worker.onmessage = ({ data }) => {
        if (id === revision.current) setState({ ...data, id });
        worker?.terminate();
      };
      worker.onerror = () =>
        setState({ error: "Comparison failed. Try a smaller selection." });
      worker.postMessage({ original, modified, options });
    }, 140);
    return () => {
      window.clearTimeout(timeout);
      worker?.terminate();
    };
  }, [original, modified, options]);

  return (
    <section className={s.app} aria-label="Text comparison">
      <div className={s.bar}>
        <div className={s.switcher}>
          <button aria-pressed={!unified} onClick={() => setUnified(false)}>
            <ColumnsIcon />
            Side by side
          </button>
          <button aria-pressed={unified} onClick={() => setUnified(true)}>
            <RowsIcon />
            Unified
          </button>
        </div>
        <div className={s.actions}>
          <button
            onClick={() => {
              setOriginal(exampleLeft.trimEnd());
              setModified(exampleRight.trimEnd());
            }}
          >
            <FileTextIcon />
            Load example
          </button>
          <button
            disabled={empty}
            onClick={() => {
              setOriginal(modified);
              setModified(original);
            }}
          >
            <ArrowsLeftRightIcon />
            Swap
          </button>
          <button
            disabled={empty}
            onClick={() => {
              setOriginal("");
              setModified("");
              setEditing(true);
            }}
          >
            <TrashIcon />
            Clear
          </button>
          <DiffSettings
            options={options}
            setOptions={setOptions}
            display={display}
            setDisplay={setDisplay}
            unified={unified}
          />
        </div>
      </div>
      <div className={s.editors} hidden={!editing}>
        <DiffEditor
          label="Original"
          source={original}
          change={setOriginal}
          notify={notify}
        />
        <DiffEditor
          label="Modified"
          source={modified}
          change={setModified}
          notify={notify}
        />
      </div>
      <div className={s.bar}>
        <div className={s.controls}>
          <button aria-expanded={editing} onClick={() => setEditing(!editing)}>
            {editing ? <CaretUpIcon /> : <CaretDownIcon />}
            {editing ? "Hide inputs" : "Show inputs"}
          </button>
          <select
            aria-label="Highlight detail"
            value={options.detail}
            onChange={(e) =>
              setOptions({
                ...options,
                detail: e.target.value as typeof options.detail,
              })
            }
          >
            {["Words", "Characters", "Lines"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          <select
            aria-label="Unchanged lines"
            value={display.context}
            onChange={(e) =>
              setDisplay({
                ...display,
                context: e.target.value as Display["context"],
              })
            }
          >
            {["All lines", "Collapse unchanged", "Differences only"].map(
              (v) => (
                <option key={v}>{v}</option>
              ),
            )}
          </select>
        </div>
        <button
          className={s.download}
          disabled={!result?.patch}
          onClick={() =>
            result?.patch &&
            downloadBlob(
              new Blob([result.patch], { type: "text/x-diff" }),
              "changes.diff",
            )
          }
        >
          <DownloadSimpleIcon />
          Export {filters.length ? "full " : ""}patch
        </button>
      </div>
      {filters.length > 0 && (
        <p className={s.note}>
          Ignoring {filters.join(", ")} in the comparison. The patch includes
          every edit.
        </p>
      )}
      {result ? (
        <DiffResults
          key={[state.id, display.context, unified].join("-")}
          result={result}
          display={display}
          unified={unified}
        />
      ) : (
        <div className={s.placeholder} role={error ? "alert" : "status"}>
          {error ||
            (empty
              ? "Paste text above or load the example to compare changes."
              : "Comparing…")}
        </div>
      )}
      {result && !result.patch && original !== modified && (
        <p role="alert">Too many changes to export a full patch.</p>
      )}
      <p className={s.note}>
        <LockSimpleIcon />
        Text stays in your browser. Up to 2 MB per input.
      </p>
      <div role="status" className={s.toast}>
        {notice}
      </div>
    </section>
  );
}
