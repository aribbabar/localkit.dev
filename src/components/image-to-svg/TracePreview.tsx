import { MinusIcon } from "@phosphor-icons/react/dist/ssr/Minus";
import { PlusIcon } from "@phosphor-icons/react/dist/ssr/Plus";
import { CornersOutIcon } from "@phosphor-icons/react/dist/ssr/CornersOut";
import { ArrowsHorizontalIcon } from "@phosphor-icons/react/dist/ssr/ArrowsHorizontal";
import { useState, useRef } from "react";
import { useObjectUrl } from "../../hooks/useObjectUrl";
import shared from "../ui/Shared.module.css";
import styles from "./ImageToSvgTool.module.css";

export default function TracePreview({
  file,
  blob,
  status,
}: {
  file: File;
  blob?: Blob;
  status: string;
}) {
  const [view, setView] = useState<"Original" | "SVG" | "Compare">("SVG");
  const [background, setBackground] = useState("Checkerboard");
  const [zoom, setZoom] = useState(1);
  const [split, setSplit] = useState(50);
  const viewport = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(0);
  const cut = `calc(${split / zoom}% + ${offset}px)`;
  const original = useObjectUrl(file);
  const vector = useObjectUrl(blob);
  function resize(value: number) {
    const box = viewport.current;
    if (box) {
      const left =
        ((box.scrollLeft + box.clientWidth / 2) * value) / zoom -
        box.clientWidth / 2;
      const top =
        ((box.scrollTop + box.clientHeight / 2) * value) / zoom -
        box.clientHeight / 2;
      requestAnimationFrame(() => box.scrollTo(left, top));
    }
    setZoom(value);
  }
  const compare = view === "Compare" && !!vector;
  return (
    <div className={styles.preview}>
      <div className={styles.tools}>
        <div className={shared.segments} role="group" aria-label="Preview">
          {(["Original", "SVG", "Compare"] as const).map((item) => (
            <button
              className={styles.tab}
              key={item}
              aria-pressed={item === view}
              onClick={() => setView(item)}
            >
              {item}
            </button>
          ))}
        </div>
        <div
          className={styles.inline}
          role="group"
          aria-label="Preview background"
        >
          {["Light", "Checkerboard", "Dark"].map((bg) => (
            <button
              className={styles.swatch}
              data-bg={bg}
              key={bg}
              aria-label={bg + " background"}
              title={bg + " background"}
              aria-pressed={bg === background}
              onClick={() => setBackground(bg)}
            />
          ))}
        </div>
        <div className={styles.inline}>
          <button
            className={styles.icon}
            title="Zoom out"
            aria-label="Zoom out"
            disabled={zoom <= 1}
            onClick={() => resize(zoom - 0.5)}
          >
            <MinusIcon />
          </button>
          <span>{zoom * 100}%</span>
          <button
            className={styles.icon}
            title="Zoom in"
            aria-label="Zoom in"
            disabled={zoom >= 5}
            onClick={() => resize(zoom + 0.5)}
          >
            <PlusIcon />
          </button>
          <button
            className={styles.icon}
            title="Fit"
            aria-label="Fit"
            onClick={() => resize(1)}
          >
            <CornersOutIcon />
          </button>
        </div>
      </div>
      <div className={styles.stage} data-bg={background}>
        <div
          className={styles.viewport}
          ref={viewport}
          onScroll={(e) => setOffset(e.currentTarget.scrollLeft)}
        >
          <div
            className={styles.canvas}
            style={{ width: zoom * 100 + "%", height: zoom * 100 + "%" }}
          >
            {original && (view !== "SVG" || !vector) && (
              <img
                src={original}
                alt="Original"
                draggable={false}
                style={
                  compare
                    ? { clipPath: `inset(0 calc(100% - ${cut}) 0 0)` }
                    : undefined
                }
              />
            )}
            {vector && view !== "Original" && (
              <img
                src={vector}
                alt="Traced SVG"
                draggable={false}
                style={
                  compare ? { clipPath: `inset(0 0 0 ${cut})` } : undefined
                }
              />
            )}
          </div>
        </div>
        {compare && (
          <>
            <span className={styles.divider} style={{ left: split + "%" }}>
              <ArrowsHorizontalIcon />
            </span>
            <input
              aria-label="Compare original and SVG"
              className={styles.split}
              type="range"
              value={split}
              onChange={(e) => setSplit(e.currentTarget.valueAsNumber)}
            />
            <span className={styles.tag}>Original</span>
            <span className={styles.tag + " " + styles.right}>SVG</span>
          </>
        )}
        {status && (
          <span className={styles.status} role="status">
            {status}
          </span>
        )}
      </div>
    </div>
  );
}
