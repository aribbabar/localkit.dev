import { useEffect, useState, type PointerEvent } from "react";
import { previewPage } from "../../workers/redact";
import { areasFor, type Area, type PageMap } from "../../lib/redaction-ranges";
import type { DetectedEntity } from "../../lib/redactor";
import { useObjectUrl } from "../../hooks/useObjectUrl";
import styles from "./InfoRedactorApp.module.css";

interface Props {
  file: File;
  pages: PageMap[];
  hits: DetectedEntity[];
  skipped: Set<number>;
  toggle: (start: number) => void;
  masked: boolean;
  areas: Area[];
  setAreas: (areas: Area[]) => void;
}
function position(a: Area) {
  return {
    left: a.left * 100 + "%",
    top: a.top * 100 + "%",
    width: (a.right - a.left) * 100 + "%",
    height: (a.bottom - a.top) * 100 + "%",
  };
}
function point(event: PointerEvent<HTMLDivElement>) {
  const rect = event.currentTarget.getBoundingClientRect();
  const clamp = (n: number) => Math.max(0, Math.min(1, n));
  return {
    x: clamp((event.clientX - rect.left) / rect.width),
    y: clamp((event.clientY - rect.top) / rect.height),
  };
}
export default function PdfPreview({
  file,
  pages,
  hits,
  skipped,
  toggle,
  masked,
  areas,
  setAreas,
}: Props) {
  const [zoom, setZoom] = useState(1);
  const [index, setIndex] = useState(0);
  const [draw, setDraw] = useState(false);
  const [start, setStart] = useState<{ x: number; y: number } | null>(null);
  const [draft, setDraft] = useState<Area | null>(null);
  const [image, setImage] = useState<Blob>();
  const [error, setError] = useState("");
  const url = useObjectUrl(image);
  const drawing = draw && !masked;
  useEffect(() => {
    let active = true;
    setImage(undefined);
    setError("");
    previewPage(file, index)
      .then((blob) => {
        if (active) setImage(blob);
      })
      .catch(() => {
        if (active) setError("Could not render this page.");
      });
    return () => {
      active = false;
    };
  }, [file, index]);
  function drag(e: PointerEvent<HTMLDivElement>) {
    if (!start || !drawing) return null;
    const { x, y } = point(e);
    return {
      page: index,
      left: Math.min(x, start.x),
      top: Math.min(y, start.y),
      right: Math.max(x, start.x),
      bottom: Math.max(y, start.y),
    };
  }
  return (
    <>
      <div className={styles.toolbar}>
        <div className={styles.bar}>
          <button
            className={styles.control}
            disabled={!index}
            onClick={() => setIndex(index - 1)}
          >
            Previous
          </button>
          <span>
            Page {index + 1} of {pages.length}
          </span>
          <button
            className={styles.control}
            disabled={index === pages.length - 1}
            onClick={() => setIndex(index + 1)}
          >
            Next
          </button>
        </div>
        <div className={styles.bar}>
          <select
            className={styles.control}
            aria-label="Zoom"
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
          >
            <option value="1">Fit width</option>
            <option value="1.5">150%</option>
            <option value="2">200%</option>
            <option value="3">300%</option>
          </select>
          {!masked && (
            <div className={styles.bar}>
              {areas.length > 0 && (
                <button
                  className={styles.link}
                  onClick={() => setAreas(areas.slice(0, -1))}
                >
                  Undo mask
                </button>
              )}
              <button
                className={styles.control}
                aria-pressed={draw}
                onClick={() => setDraw(!draw)}
              >
                {draw ? "Done drawing" : "Draw mask"}
              </button>
            </div>
          )}
        </div>
      </div>
      <div className={styles.canvas} key={index}>
        {error ? (
          <p role="alert">{error}</p>
        ) : image && url ? (
          <div
            className={styles.paper}
            style={{ width: zoom * 100 + "%", maxWidth: zoom * 52 + "rem" }}
            data-draw={drawing}
            onPointerDown={(e) => {
              if (!drawing || !e.isPrimary || e.button !== 0) return;
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              setStart(point(e));
            }}
            onPointerMove={(e) => {
              if (start && e.isPrimary) setDraft(drag(e));
            }}
            onPointerUp={(e) => {
              if (!e.isPrimary) return;
              const a = drag(e);
              if (a && a.right > a.left && a.bottom > a.top)
                setAreas([...areas, a]);
              setDraft(null);
              setStart(null);
            }}
            onPointerCancel={() => {
              setStart(null);
              setDraft(null);
            }}
          >
            <img src={url} alt={"PDF page " + (index + 1)} draggable={false} />
            {hits.flatMap((h) =>
              areasFor(pages[index], index, h).map((a, i) =>
                masked ? (
                  skipped.has(h.start) ? null : (
                    <span
                      key={h.start + "-" + i}
                      className={styles.mask}
                      style={position(a)}
                    />
                  )
                ) : (
                  <button
                    key={h.start + "-" + i}
                    aria-label={h.text}
                    title={h.type}
                    aria-pressed={!skipped.has(h.start)}
                    className={styles.overlay}
                    style={position(a)}
                    onClick={() => toggle(h.start)}
                  />
                ),
              ),
            )}
            {areas.map(
              (a, i) =>
                a.page === index &&
                (masked ? (
                  <span key={i} className={styles.mask} style={position(a)} />
                ) : (
                  <button
                    key={i}
                    aria-label={"Remove mask " + (i + 1)}
                    className={styles.mask}
                    style={position(a)}
                    onClick={() => setAreas(areas.filter((item) => item !== a))}
                  />
                )),
            )}
            {draft && <span className={styles.mask} style={position(draft)} />}
          </div>
        ) : (
          <p>Loading page…</p>
        )}
      </div>
    </>
  );
}
