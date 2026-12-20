import { ArrowsOutIcon } from "@phosphor-icons/react/dist/ssr/ArrowsOut";
import { ArrowClockwiseIcon } from "@phosphor-icons/react/dist/ssr/ArrowClockwise";
import { MinusIcon } from "@phosphor-icons/react/dist/ssr/Minus";
import { PlusIcon } from "@phosphor-icons/react/dist/ssr/Plus";
import shared from "../ui/Shared.module.css";
import { useEffect, useState, useRef } from "react";
import {
  prepare,
  defaults,
  type Adjustments,
} from "../../lib/ocr-preprocessing";
import { needsReview, type Input, type Result } from "../../lib/ocr";
import styles from "./ImageToTextTool.module.css";

const filters = {
  grayscale: "Grayscale",
  contrast: "Boost contrast",
  invert: "Invert colors",
  upscale: "Upscale 2×",
};
const edges = ["left", "top", "right", "bottom"] as const;
type Box = Result["boxes"][number];

export default function ImagePreview({
  item,
  change,
  disabled,
  focusWord,
  active,
}: {
  item: Input;
  change: (settings: Adjustments) => void;
  disabled: boolean;
  active?: Box;
  focusWord: (box: Box) => void;
}) {
  const pane = useRef<HTMLElement>(null);
  const [zoom, setZoom] = useState(100);
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [ratio, setRatio] = useState(1);
  const host = useRef<HTMLDivElement>(null);
  const { file, page, settings } = item;
  const result = item.changed ? undefined : item.result;
  useEffect(() => {
    let stale = false;
    const el = host.current!;
    setError("");
    const timer = setTimeout(() => {
      prepare(file, page, settings, true)
        .then((canvas) => {
          if (stale) {
            canvas.width = 0;
            return;
          }
          setRatio(canvas.width / canvas.height);
          el.replaceChildren(canvas);
        })
        .catch(() => {
          if (!stale)
            setError(
              "Preview unavailable. Check the file format or try a smaller image.",
            );
        });
    }, 100);
    return () => {
      stale = true;
      clearTimeout(timer);
      el.replaceChildren();
    };
  }, [file, page, settings]);

  return (
    <section
      ref={pane}
      className={`${shared.card} ${styles.preview}`}
      aria-label="Image preview"
    >
      <div className={`${shared.toolbar} ${styles.header}`}>
        <h2 className={shared.heading}>Preview</h2>
        <div className={shared.inline}>
          <button
            disabled={disabled}
            onClick={() =>
              change({ ...settings, rotation: (settings.rotation + 90) % 360 })
            }
          >
            <ArrowClockwiseIcon className={shared.icon} /> Rotate 90°
          </button>
          <div className={shared.segments}>
            <button
              aria-label="Zoom out"
              disabled={zoom <= 50}
              onClick={() => setZoom(zoom - 25)}
            >
              <MinusIcon className={shared.icon} />
            </button>
            <button aria-label="Reset zoom" onClick={() => setZoom(100)}>
              {zoom}%
            </button>
            <button
              aria-label="Zoom in"
              disabled={zoom >= 300}
              onClick={() => setZoom(zoom + 25)}
            >
              <PlusIcon className={shared.icon} />
            </button>
          </div>
          {typeof document !== "undefined" && document.fullscreenEnabled && (
            <button
              aria-label="Toggle full screen"
              title="Toggle full screen"
              onClick={() => {
                if (document.fullscreenElement) void document.exitFullscreen();
                else
                  void pane.current
                    ?.requestFullscreen()
                    .catch(() => setError("Full screen unavailable."));
              }}
            >
              <ArrowsOutIcon className={shared.icon} />
            </button>
          )}
        </div>
      </div>
      <div className={styles.viewport}>
        {error && <p role="alert">{error}</p>}
        <div
          className={styles.sheet}
          style={{ width: `min(${zoom}%, ${ratio * zoom}cqh)` }}
        >
          <div ref={host} role="img" aria-label={item.name} />
          {result?.boxes.map(
            (box, i) =>
              (show || needsReview(box) || active === box) && (
                <button
                  key={i}
                  className={styles.box}
                  data-low={needsReview(box)}
                  data-active={active === box}
                  ref={(el) => {
                    if (el && active === box)
                      el.scrollIntoView({
                        block: "nearest",
                        inline: "nearest",
                      });
                  }}
                  title={box.word + " · " + Math.round(box.confidence) + "%"}
                  aria-label={box.word}
                  style={{
                    left: box.x * 100 + "%",
                    top: box.y * 100 + "%",
                    width: box.w * 100 + "%",
                    height: box.h * 100 + "%",
                  }}
                  onClick={() => {
                    if (document.fullscreenElement)
                      void document.exitFullscreen();
                    focusWord(box);
                  }}
                />
              ),
          )}
        </div>
      </div>
      <div className={`${shared.label} ${styles.footer}`}>
        {result ? (
          <>
            <label className={shared.checkboxLabel}>
              <input
                type="checkbox"
                checked={show}
                onChange={(e) => setShow(e.target.checked)}
              />{" "}
              Show all words
            </label>
            <span className={shared.fileName} title={item.name}>
              {item.name}
            </span>
          </>
        ) : (
          <span className={shared.fileName} title={item.name}>
            {item.name}
          </span>
        )}
      </div>
    </section>
  );
}
export function ImageAdjustments({
  settings,
  change,
  disabled,
}: {
  settings: Adjustments;
  change: (settings: Adjustments) => void;
  disabled: boolean;
}) {
  return (
    <fieldset
      disabled={disabled}
      className={`${shared.card} ${styles.controls}`}
    >
      <legend className={shared.visuallyHidden}>Image adjustments</legend>
      <div>
        <div className={shared.panelHeader}>
          <h2 className={shared.heading}>Crop edges (%)</h2>
          <button
            className={shared.clearButton}
            onClick={() => change(defaults)}
          >
            Reset image
          </button>
        </div>
        <div className={styles.edges}>
          {edges.map((side) => (
            <label className={shared.label} key={side}>
              {side}
              <input
                className={shared.input}
                type="number"
                min="0"
                max="95"
                value={settings[side]}
                onChange={(e) => {
                  const opposite = edges[(edges.indexOf(side) + 2) % 4];
                  change({
                    ...settings,
                    [side]: Math.min(
                      95 - settings[opposite],
                      Math.max(0, Math.round(Number(e.target.value))),
                    ),
                  });
                }}
              />
            </label>
          ))}
        </div>
      </div>
      <div>
        <h2 className={shared.panelTitle}>Improve image</h2>
        <div className={styles.filters}>
          {(Object.keys(filters) as (keyof typeof filters)[]).map((key) => (
            <label className={shared.checkboxLabel} key={key}>
              <input
                type="checkbox"
                checked={settings[key]}
                onChange={(e) =>
                  change({ ...settings, [key]: e.target.checked })
                }
              />
              {filters[key]}
            </label>
          ))}
        </div>
      </div>
    </fieldset>
  );
}
