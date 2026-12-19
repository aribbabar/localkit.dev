import { useState, useRef, Fragment } from "react";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import {
  applyRedactions,
  findAll,
  mergeRanges,
  span,
  type Area,
  type PageMap,
} from "../../lib/redaction-ranges";
import type { DetectedEntity, RedactionStyle } from "../../lib/redactor";
import PdfPreview from "./PdfPreview";
import shared from "../ui/Shared.module.css";
import styles from "./InfoRedactorApp.module.css";

interface Props {
  file: File;
  text: string;
  pages: PageMap[];
  initial: DetectedEntity[];
  style: RedactionStyle;
  save: (matches: DetectedEntity[], areas: Area[]) => void;
  busy: string;
}
export default function Review({
  file,
  text,
  pages,
  initial,
  style,
  save,
  busy,
}: Props) {
  const [hits, setHits] = useState(initial);
  const [skipped, setSkipped] = useState(new Set<number>());
  const [areas, setAreas] = useState<Area[]>([]);
  const [masked, setMasked] = useState(false);
  const [asText, setAsText] = useState(false);
  const [query, setQuery] = useState("");
  const [selection, setSelection] = useState<DetectedEntity | null>(null);
  const pre = useRef<HTMLPreElement>(null);
  const selected = hits.filter((h) => !skipped.has(h.start));
  const count = selected.length + areas.length;
  const pdf = pages.length > 0;
  const found = query.trim() ? findAll(text, query) : [];
  function toggle(start: number) {
    const next = new Set(skipped);
    if (next.has(start)) next.delete(start);
    else next.add(start);
    setSkipped(next);
  }
  function add(extra: DetectedEntity[]) {
    const keep = hits.filter(
      (h) =>
        !skipped.has(h.start) ||
        !extra.some((e) => e.start < h.end && e.end > h.start),
    );
    setHits(mergeRanges(text, [...keep, ...extra]));
    setSkipped(
      new Set(
        [...skipped].filter((start) => keep.some((h) => h.start === start)),
      ),
    );
    setQuery("");
    setSelection(null);
    window.getSelection()?.removeAllRanges();
  }
  function capture() {
    const sel = window.getSelection(),
      root = pre.current;
    if (!root || !sel?.rangeCount || sel.isCollapsed) return setSelection(null);
    const range = sel.getRangeAt(0);
    if (!root.contains(range.commonAncestorContainer))
      return setSelection(null);
    const before = document.createRange();
    before.selectNodeContents(root);
    before.setEnd(range.startContainer, range.startOffset);
    const start = before.toString().length;
    setSelection(span(text, start, start + range.toString().length));
  }
  return (
    <>
      <section className={shared.panel}>
        <div className={styles.toolbar}>
          <div className={styles.bar}>
            <h2 className={shared.heading}>Review matches</h2>
            <span className={styles.count} aria-live="polite">
              {count} selected
            </span>
          </div>
          <div className={styles.switcher}>
            {["Original", "Redacted"].map((name, i) => (
              <button
                key={name}
                aria-pressed={masked === !!i}
                onClick={() => {
                  setMasked(!!i);
                  setSelection(null);
                }}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
        {!masked && (
          <div className={styles.toolbar}>
            {text.trim() && (
              <div className={styles.search}>
                <input
                  type="search"
                  aria-label="Find text"
                  placeholder="Find text…"
                  value={query}
                  className={shared.input}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <button
                  className={styles.control}
                  disabled={!found.length}
                  onClick={() => add(found)}
                >
                  Redact all{query && " (" + found.length + ")"}
                </button>
              </div>
            )}
            <div className={styles.bar}>
              {pdf && text.trim() && (
                <button
                  className={styles.control}
                  onClick={() => {
                    setAsText(!asText);
                    setSelection(null);
                  }}
                >
                  {asText ? "Show PDF" : "Text view"}
                </button>
              )}
              {(!pdf || asText) && (
                <button
                  className={styles.control}
                  disabled={!selection?.text.trim()}
                  onClick={() => selection && add([selection])}
                >
                  Redact selection
                </button>
              )}
            </div>
          </div>
        )}
        {pdf && (
          <div hidden={asText && !masked}>
            <PdfPreview
              file={file}
              pages={pages}
              hits={hits}
              skipped={skipped}
              toggle={toggle}
              masked={masked}
              areas={areas}
              setAreas={setAreas}
            />
          </div>
        )}
        {(!pdf || (asText && !masked)) && (
          <pre
            className={styles.preview}
            tabIndex={0}
            ref={pre}
            onMouseUp={capture}
            onTouchEnd={() => requestAnimationFrame(capture)}
            onKeyUp={capture}
          >
            {masked ? (
              applyRedactions(text, selected, style)
            ) : (
              <>
                {hits.map((hit, i) => (
                  <Fragment key={hit.start}>
                    {text.slice(i ? hits[i - 1].end : 0, hit.start)}
                    <button
                      title={hit.type}
                      aria-pressed={!skipped.has(hit.start)}
                      className={styles.mark}
                      onClick={() => {
                        if (
                          window.getSelection()?.isCollapsed ||
                          !pre.current?.contains(
                            window.getSelection()?.anchorNode ?? null,
                          )
                        )
                          toggle(hit.start);
                      }}
                    >
                      {hit.text}
                    </button>
                  </Fragment>
                ))}
                {text.slice(hits.at(-1)?.end ?? 0)}
              </>
            )}
          </pre>
        )}
        <div className={styles.foot}>
          <span>
            {!hits.length && !areas.length && text.trim()
              ? "No automatic matches. "
              : ""}
            Check for missed details before sharing.
            {pdf &&
              " PDF copies are image-only. Text won’t be searchable or selectable."}
          </span>
          {!!hits.length && !masked && (
            <button
              className={styles.link}
              onClick={() =>
                setSkipped(
                  selected.length
                    ? new Set(hits.map((h) => h.start))
                    : new Set(),
                )
              }
            >
              {selected.length ? "Deselect matches" : "Select matches"}
            </button>
          )}
        </div>
      </section>
      <button
        className={styles.process}
        disabled={!count || !!busy}
        onClick={() => save(selected, areas)}
      >
        <DownloadSimpleIcon size={18} />
        {busy || "Download redacted copy"}
      </button>
    </>
  );
}
