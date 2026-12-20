import { useRef, useState, useLayoutEffect, type PointerEvent } from "react";
import { move, rect, type Mask } from "../../lib/image-redactor/geometry";
import { paint } from "../../lib/image-redactor/render";
import s from "./ImageRedactorApp.module.css";

export const tools = ["Draw", "Select", "Pan"] as const;
export type Tool = (typeof tools)[number];
interface Props {
  image: ImageBitmap;
  masks: Mask[];
  selected?: Mask;
  tool: Tool;
  original: boolean;
  zoom: number;
  select: (id?: number) => void;
  create: () => Mask;
  commit: (m: Mask) => void;
}
export default function Viewport({
  image,
  masks,
  selected,
  tool,
  original,
  zoom,
  select,
  create,
  commit,
}: Props) {
  const view = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const [fit, setFit] = useState(1);
  const [draft, setDraft] = useState<Mask>();
  const drag = useRef<{
    id: number;
    startX: number;
    startY: number;
    update: (e: PointerEvent) => Mask | undefined;
  } | null>(null);
  const scale = Math.min(1, 2400 / Math.max(image.width, image.height));
  useLayoutEffect(() => {
    const el = view.current!;
    function measure() {
      setFit(
        Math.max(
          0,
          Math.min(
            (el.clientWidth - 36) / image.width,
            (el.clientHeight - 36) / image.height,
          ),
        ),
      );
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [image]);
  useLayoutEffect(() => {
    const visible = draft
      ? [...masks.filter((m) => m.id !== draft.id), draft]
      : masks;
    paint(canvas.current!, image, original ? [] : visible);
  }, [image, masks, original, draft]);
  useLayoutEffect(() => {
    if (drag.current) return;
    const el = view.current!;
    const r = canvas.current!.getBoundingClientRect(),
      v = el.getBoundingClientRect();
    const x = selected ? selected.x + selected.w / 2 : 0.5,
      y = selected ? selected.y + selected.h / 2 : 0.5;
    el.scrollLeft += r.left + x * r.width - v.left - el.clientWidth / 2;
    el.scrollTop += r.top + y * r.height - v.top - el.clientHeight / 2;
  }, [zoom, selected?.id]);
  function start(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || drag.current || original) return;
    const el = view.current!,
      bounds = canvas.current!.getBoundingClientRect();
    const startX = e.clientX,
      startY = e.clientY;
    const x = (startX - bounds.left) / bounds.width,
      y = (startY - bounds.top) / bounds.height;
    const left = el.scrollLeft,
      top = el.scrollTop;
    const handle = (e.target as HTMLElement).dataset.handle;
    const hit = handle
      ? selected
      : tool === "Select"
        ? masks.findLast(
            (m) =>
              m.enabled &&
              x >= m.x &&
              x <= m.x + m.w &&
              y >= m.y &&
              y <= m.y + m.h,
          )
        : undefined;
    if (tool === "Select" && !hit) {
      select();
      return;
    }
    if (tool !== "Pan" && !hit && (x < 0 || x > 1 || y < 0 || y > 1)) return;
    const base = hit ?? create();
    if (tool === "Select") select(hit?.id);
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      id: e.pointerId,
      startX,
      startY,
      update(event) {
        const dx = event.clientX - startX,
          dy = event.clientY - startY;
        if (tool === "Pan") {
          el.scrollLeft = left - dx;
          el.scrollTop = top - dy;
          return;
        }
        const u = dx / bounds.width,
          v = dy / bounds.height;
        if (handle)
          return {
            ...base,
            ...rect(
              handle.includes("w") ? base.x + base.w : base.x,
              handle.includes("n") ? base.y + base.h : base.y,
              base.x + (handle.includes("w") ? 0 : base.w) + u,
              base.y + (handle.includes("n") ? 0 : base.h) + v,
            ),
          };
        return hit
          ? move(base, u, v)
          : { ...base, ...rect(x, y, x + u, y + v) };
      },
    };
  }
  function cancel() {
    setDraft(undefined);
    drag.current = null;
  }
  const focus = draft ?? selected;
  return (
    <div
      className={s.viewport}
      ref={view}
      data-tool={tool}
      aria-label="Image workspace"
      role="region"
      onPointerDown={start}
      onPointerMove={(e) => {
        if (drag.current?.id === e.pointerId) setDraft(drag.current.update(e));
      }}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
      onPointerUp={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        const next = d.update(e);
        if (
          next &&
          next.w * image.width >= 1 &&
          next.h * image.height >= 1 &&
          (d.startX !== e.clientX || d.startY !== e.clientY)
        )
          commit(next);
        cancel();
      }}
    >
      <div className={s.stage}>
        <div
          className={s.frame}
          style={{
            width: image.width * fit * zoom,
            height: image.height * fit * zoom,
          }}
        >
          <canvas
            ref={canvas}
            width={Math.max(1, Math.round(image.width * scale))}
            height={Math.max(1, Math.round(image.height * scale))}
            aria-label="Image preview"
          />
          {!original && focus && tool !== "Pan" && (
            <div
              className={s.selection}
              style={{
                left: focus.x * 100 + "%",
                top: focus.y * 100 + "%",
                width: focus.w * 100 + "%",
                height: focus.h * 100 + "%",
              }}
            >
              {tool === "Select" &&
                ["nw", "ne", "sw", "se"].map((h) => (
                  <span
                    key={h}
                    data-handle={h}
                    style={{
                      top: h.includes("n") ? 0 : "100%",
                      left: h.includes("w") ? 0 : "100%",
                      cursor: h + "-resize",
                    }}
                  />
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
