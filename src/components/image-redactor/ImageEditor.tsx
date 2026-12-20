import { useEffect, useReducer, useRef, useState } from "react";
import {
  move,
  clamp,
  type Mask,
  type Style,
} from "../../lib/image-redactor/geometry";
import { history, initial } from "../../lib/image-redactor/history";
import { download } from "../../lib/image-redactor/render";
import DetectionPanel, { Review } from "./DetectionPanel";
import Viewport, { tools, type Tool } from "./Viewport";
import s from "./ImageRedactorApp.module.css";

export default function ImageEditor({
  image,
  name,
  close,
}: {
  image: ImageBitmap;
  name: string;
  close: () => void;
}) {
  const [{ current: masks, past, future }, edit] = useReducer(history, initial);
  const [id, setId] = useState<number>();
  const [tool, setTool] = useState<Tool>("Draw");
  const [zoom, setZoom] = useState(1),
    [original, reveal] = useState(false);
  const [busy, setBusy] = useState(false),
    [saving, setSaving] = useState(false);
  const [format, setFormat] = useState("png"),
    [quality, setQuality] = useState(95);
  const [error, setError] = useState(""),
    [sheet, setSheet] = useState(false);
  const [style, setStyle] = useState<Style>({
    kind: "Solid",
    strength: 18,
    color: "#000000",
  });
  const next = useRef(0);
  const selected = masks.find((m) => m.id === id);
  const active = selected ?? style;
  function create(): Mask {
    return {
      ...style,
      id: ++next.current,
      enabled: true,
      category: "Manual",
      x: 0.3,
      y: 0.4,
      w: 0.4,
      h: 0.2,
    };
  }
  function select(key?: number) {
    setId(key);
    setTool("Select");
  }
  function commit(mask: Mask) {
    edit((items) =>
      items.some((m) => m.id === mask.id)
        ? items.map((m) => (m.id === mask.id ? mask : m))
        : [...items, mask],
    );
    setId(mask.id);
  }
  function change(patch: Partial<Style>) {
    if (selected) commit({ ...selected, ...patch });
    else setStyle({ ...style, ...patch });
  }
  function remove() {
    edit((items) => items.filter((m) => m.id !== id));
    setId(undefined);
  }
  function switchTool(t: Tool) {
    setTool(t);
    if (t === "Draw") setId(undefined);
  }
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement
      )
        return;
      const key = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey) {
        if (key === "z" || key === "y") {
          e.preventDefault();
          edit(e.shiftKey || key === "y" ? "redo" : "undo");
        }
        return;
      }
      if (key === "escape") {
        setSheet(false);
        select();
        reveal(false);
      }
      if (key === "d") switchTool("Draw");
      if (key === "v") switchTool("Select");
      if (key === "h") switchTool("Pan");
      if (!selected) return;
      if (key === "delete" || key === "backspace") {
        e.preventDefault();
        remove();
      }
      if (!key.startsWith("arrow")) return;
      e.preventDefault();
      const dx =
        (Number(key === "arrowright") - Number(key === "arrowleft")) /
        image.width;
      const dy =
        (Number(key === "arrowdown") - Number(key === "arrowup")) /
        image.height;
      commit(
        e.shiftKey
          ? {
              ...selected,
              w: Math.max(
                1 / image.width,
                clamp(selected.w + dx, 1 - selected.x),
              ),
              h: Math.max(
                1 / image.height,
                clamp(selected.h + dy, 1 - selected.y),
              ),
            }
          : move(selected, dx, dy),
      );
    }
    const hide = () => reveal(false);
    window.addEventListener("keydown", keys);
    window.addEventListener("blur", hide);
    return () => {
      window.removeEventListener("keydown", keys);
      window.removeEventListener("blur", hide);
    };
  });
  async function save() {
    setSaving(true);
    setError("");
    try {
      await download(image, masks, name, format, quality);
    } catch {
      setError("Couldn’t export this image. Try PNG or a smaller image.");
    } finally {
      setSaving(false);
    }
  }
  const weak = masks.some((m) => m.enabled && m.kind !== "Solid");
  return (
    <div className={s.editor}>
      <div className={s.header}>
        <strong title={name}>{name}</strong>
        <small>
          {image.width} × {image.height}
        </small>
        <button disabled={!past.length} onClick={() => edit("undo")}>
          Undo
        </button>
        <button disabled={!future.length} onClick={() => edit("redo")}>
          Redo
        </button>
        <button disabled={saving} onClick={close}>
          Remove image
        </button>
      </div>
      <div className={s.grid}>
        <div className={s.work}>
          <div className={s.row}>
            {tools.map((t) => (
              <button
                key={t}
                aria-pressed={tool === t}
                onClick={() => switchTool(t)}
              >
                {t}
              </button>
            ))}
            <button
              onClick={() => {
                const m = create();
                commit(m);
                select(m.id);
              }}
            >
              Add mask
            </button>
          </div>
          <Viewport
            {...{
              image,
              masks,
              tool,
              selected,
              original,
              zoom,
              create,
              commit,
              select,
            }}
          />
          <div className={s.row}>
            <button
              aria-label="Zoom out"
              disabled={zoom <= 1}
              onClick={() => setZoom(zoom / 2)}
            >
              −
            </button>
            <button onClick={() => setZoom(1)}>Fit {zoom}×</button>
            <button
              aria-label="Zoom in"
              disabled={zoom >= 8}
              onClick={() => setZoom(zoom * 2)}
            >
              +
            </button>
            <button
              className={s.original}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                reveal(true);
              }}
              onLostPointerCapture={() => reveal(false)}
              onPointerUp={() => reveal(false)}
              onKeyDown={(e) => {
                if ([" ", "Enter"].includes(e.key)) reveal(true);
              }}
              onKeyUp={() => reveal(false)}
              onBlur={() => reveal(false)}
            >
              Hold for original
            </button>
          </div>
          <small>
            {tool === "Draw"
              ? "Drag to cover an area. Choose Select to adjust it."
              : tool === "Pan"
                ? "Zoom in and drag to move around."
                : "Drag a mask or its corners. Use arrows to move and Shift + arrows to resize."}
          </small>
          <button
            className={s.mobile}
            aria-expanded={sheet}
            onClick={() => setSheet(true)}
          >
            Settings, scan & download
          </button>
        </div>
        <aside data-open={sheet}>
          <button className={s.mobile} onClick={() => setSheet(false)}>
            Back to image
          </button>
          <section>
            <div className={s.row}>
              <h2>{selected ? "Selected mask" : "New masks"}</h2>
              {selected && <button onClick={remove}>Delete</button>}
            </div>
            <div className={s.row}>
              {(["Solid", "Pixelate", "Blur"] as const).map((kind) => (
                <button
                  key={kind}
                  aria-pressed={active.kind === kind}
                  onClick={() => change({ kind })}
                >
                  {kind}
                </button>
              ))}
            </div>
            {active.kind === "Solid" ? (
              <label>
                Fill color
                <input
                  type="color"
                  value={active.color}
                  onChange={(e) => change({ color: e.target.value })}
                />
              </label>
            ) : (
              <label>
                Strength
                <input
                  type="range"
                  min="4"
                  max="72"
                  value={active.strength}
                  onChange={(e) => change({ strength: +e.target.value })}
                />
              </label>
            )}
            {(weak || active.kind !== "Solid") && (
              <small>
                Blur and pixelation may reveal details. Use solid fill for
                sensitive information.
              </small>
            )}
          </section>
          <DetectionPanel
            {...{ busy, setBusy, image }}
            add={(found) => {
              const additions = found.map((box) => ({
                ...create(),
                ...box,
                kind: "Solid" as const,
                color: "#000000",
              }));
              edit((items) => [
                ...items,
                ...additions.filter(
                  (a) =>
                    !items.some(
                      (b) =>
                        b.category === a.category &&
                        b.x === a.x &&
                        b.y === a.y &&
                        b.w === a.w &&
                        b.h === a.h,
                    ),
                ),
              ]);
              select();
            }}
          />
          {!!masks.length && (
            <Review
              {...{ masks, id }}
              select={(key) => {
                select(key);
                setSheet(false);
              }}
              toggle={(keys, enabled) =>
                edit((items) =>
                  items.map((m) =>
                    keys.includes(m.id) ? { ...m, enabled } : m,
                  ),
                )
              }
            />
          )}
          <section>
            <label>
              Export as
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
              >
                {["png", "jpeg", "webp"].map((f) => (
                  <option key={f} value={f}>
                    {f.toUpperCase()}
                  </option>
                ))}
              </select>
            </label>
            {format !== "png" && (
              <label>
                Quality {quality}%
                <input
                  type="range"
                  min="10"
                  max="100"
                  value={quality}
                  onChange={(e) => setQuality(+e.target.value)}
                />
              </label>
            )}
            <button
              className={s.save}
              disabled={saving || busy || !masks.some((m) => m.enabled)}
              onClick={save}
            >
              {saving ? "Saving…" : "Download redacted copy"}
            </button>
            <small>Full resolution · Original metadata removed</small>
            {error && <p role="alert">{error}</p>}
          </section>
        </aside>
      </div>
    </div>
  );
}
