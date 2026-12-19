import { FolderOpenIcon } from "@phosphor-icons/react/dist/ssr/FolderOpen";
import { ClipboardTextIcon } from "@phosphor-icons/react/dist/ssr/ClipboardText";
import { MinusIcon } from "@phosphor-icons/react/dist/ssr/Minus";
import { PlusIcon } from "@phosphor-icons/react/dist/ssr/Plus";
import { CornersInIcon } from "@phosphor-icons/react/dist/ssr/CornersIn";
import { CornersOutIcon } from "@phosphor-icons/react/dist/ssr/CornersOut";
import { CheckIcon } from "@phosphor-icons/react/dist/ssr/Check";
import { CopyIcon } from "@phosphor-icons/react/dist/ssr/Copy";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import { ImageIcon } from "@phosphor-icons/react/dist/ssr/Image";
import { PlayIcon } from "@phosphor-icons/react/dist/ssr/Play";
import shared from "../ui/Shared.module.css";
import styles from "./SvgViewerTool.module.css";
import { useState, useRef, useEffect, useMemo } from "react";
import { inspectSvg, hasAnimation } from "../../lib/svg";

type BgMode = "dark" | "light" | "checker";

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">
  <circle cx="100" cy="100" r="80" fill="#a855f7" opacity="0.8">
    <animate attributeName="r" values="80;60;80" dur="2s" repeatCount="indefinite"/>
  </circle>
  <circle cx="100" cy="100" r="50" fill="#06b6d4" opacity="0.8">
    <animate attributeName="r" values="50;70;50" dur="2s" repeatCount="indefinite"/>
  </circle>
</svg>`;

type Size = { width: number; height: number };
function useViewport(ref: React.RefObject<HTMLDivElement | null>) {
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      }),
    );
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

export default function SvgViewerTool() {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [background, setBackground] = useState<BgMode>("checker");
  const [zoom, setZoom] = useState<number | null>(null);
  const [full, setFull] = useState(false);
  const [natural, setNatural] = useState<Size | null>(null);
  const [failed, setFailed] = useState(false);
  const [preview, setPreview] = useState<{ blob: Blob; url: string } | null>(
    null,
  );
  const panel = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const pending = useRef(0);
  const pan = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
  } | null>(null);
  const size = useViewport(viewport);
  const source = useMemo(() => (code.trim() ? inspectSvg(code) : null), [code]);
  const root = source?.root;
  const viewBox = root?.getAttribute("viewBox");
  const width = root?.getAttribute("width");
  const height = root?.getAttribute("height");
  const blob = useMemo(
    () => (root ? new Blob([code], { type: "image/svg+xml" }) : null),
    [code, root],
  );
  const url = preview?.blob === blob ? preview.url : "";
  const error =
    source?.error ||
    (failed
      ? "The browser could not render this SVG. Check its dimensions and xmlns attribute."
      : "");
  const ready = !!blob && !error;
  const fit = natural
    ? Math.max(
        0.01,
        Math.min(
          (size.width - 32) / natural.width,
          (size.height - 32) / natural.height,
          4,
        ) * 100,
      )
    : 100;
  const scale = zoom ?? fit;
  const canPan =
    !!natural &&
    ((natural.width * scale) / 100 > size.width ||
      (natural.height * scale) / 100 > size.height);

  useEffect(() => {
    setNatural(null);
    setFailed(false);
    if (!blob) {
      setPreview(null);
      return;
    }
    const next = URL.createObjectURL(blob);
    setPreview({ blob, url: next });
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  useEffect(() => {
    const el = viewport.current!;
    el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
    el.scrollTop = (el.scrollHeight - el.clientHeight) / 2;
  }, [scale, natural, size]);
  useEffect(() => {
    const sync = () => setFull(document.fullscreenElement === panel.current);
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.fullscreenElement) setFull(false);
    };
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);
  async function fullscreen() {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    if (full) {
      setFull(false);
      return;
    }
    try {
      await panel.current!.requestFullscreen();
    } catch {
      setFull(true);
    }
  }
  function replace(text: string, filename = "") {
    pending.current++;
    setName(filename);
    setCode(text);
    setZoom(null);
    setCopied(false);
    setMessage("");
  }
  async function openFile(file?: File) {
    if (!file) return;
    const id = ++pending.current;
    if (!/\.svg$/i.test(file.name)) {
      setMessage("Choose an .svg file.");
      return;
    }
    try {
      const text = await file.text();
      if (id !== pending.current) return;
      if (!text.trim()) {
        setMessage("This SVG file is empty.");
        return;
      }
      replace(text, file.name);
    } catch {
      if (id === pending.current) setMessage("Could not open this file.");
    }
  }
  async function paste() {
    const id = ++pending.current;
    try {
      const text = await navigator.clipboard.readText();
      if (id === pending.current) replace(text);
    } catch {
      if (id === pending.current) {
        setMessage("Paste directly into the code editor.");
        editor.current?.focus();
      }
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setMessage("");
    } catch {
      editor.current?.select();
      setMessage("Copy the selected code manually.");
    }
  }
  function download() {
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = name || "image.svg";
    a.click();
  }
  const open = (
    <button className={styles.open} onClick={() => fileInput.current?.click()}>
      <FolderOpenIcon size={17} />
      Open file
    </button>
  );
  return (
    <div className={styles.viewer}>
      <input
        ref={fileInput}
        hidden
        type="file"
        accept=".svg,image/svg+xml"
        onChange={(e) => {
          openFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <div
        className={styles.panel}
        ref={panel}
        data-full={full}
        data-dragging={dragging}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) {
            e.preventDefault();
            setDragging(true);
          }
        }}
        onDragLeave={(e) => {
          if (!(
            e.relatedTarget instanceof Node &&
            e.currentTarget.contains(e.relatedTarget)
          ))
            setDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          openFile(e.dataTransfer.files[0]);
        }}
      >
        {source && (
          <div className={styles.toolbar}>
            <div className={styles.row}>
              <div
                className={shared.segments}
                role="group"
                aria-label="Preview background"
              >
                {(["light", "dark", "checker"] as const).map((mode) => (
                  <button
                    key={mode}
                    className={styles.swatch}
                    aria-pressed={background === mode}
                    title={
                      mode === "checker"
                        ? "Checkerboard"
                        : mode === "light"
                          ? "Light"
                          : "Dark"
                    }
                    onClick={() => setBackground(mode)}
                  >
                    <span data-bg={mode} />
                  </button>
                ))}
              </div>
              {!full && open}
            </div>
            <div className={styles.zoom}>
              <button
                aria-label="Zoom out"
                disabled={!ready || scale <= Math.min(fit, 25)}
                onClick={() =>
                  setZoom(
                    Math.max(
                      Math.min(fit, 25),
                      Math.ceil(scale / 25) * 25 - 25,
                    ),
                  )
                }
              >
                <MinusIcon size={15} />
              </button>
              <button
                className={styles.percent}
                title="Actual size"
                disabled={!ready}
                onClick={() => setZoom(100)}
              >
                {Number(scale.toFixed(scale < 1 ? 2 : 0))}%
              </button>
              <button
                aria-label="Zoom in"
                disabled={!ready || scale >= 400}
                onClick={() =>
                  setZoom(Math.min(400, Math.floor(scale / 25) * 25 + 25))
                }
              >
                <PlusIcon size={15} />
              </button>
              <button
                aria-pressed={zoom === null}
                disabled={!ready}
                onClick={() => setZoom(null)}
              >
                Fit
              </button>
              <button
                title={full ? "Exit fullscreen" : "Fullscreen"}
                disabled={!ready && !full}
                onClick={fullscreen}
              >
                {full ? (
                  <CornersInIcon size={18} />
                ) : (
                  <CornersOutIcon size={18} />
                )}
              </button>
            </div>
          </div>
        )}
        <div
          className={styles.viewport}
          ref={viewport}
          data-bg={ready ? background : undefined}
          data-pan={canPan}
          tabIndex={canPan ? 0 : undefined}
          aria-label="SVG preview area"
          role="region"
          onPointerDown={(e) => {
            if (!canPan || e.button !== 0) return;
            const el = e.currentTarget;
            el.setPointerCapture(e.pointerId);
            pan.current = {
              x: e.clientX,
              y: e.clientY,
              left: el.scrollLeft,
              top: el.scrollTop,
            };
          }}
          onPointerMove={(e) => {
            const p = pan.current;
            if (!p || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
            e.currentTarget.scrollLeft = p.left + p.x - e.clientX;
            e.currentTarget.scrollTop = p.top + p.y - e.clientY;
          }}
          onLostPointerCapture={() => {
            pan.current = null;
          }}
        >
          {!source ? (
            <div className={styles.empty}>
              <ImageIcon size={36} />
              <strong>Drop an SVG here</strong>
              <div className={styles.row}>
                {open}
                <button className={styles.paste} onClick={paste}>
                  <ClipboardTextIcon size={17} />
                  Paste SVG
                </button>
              </div>
              <button
                className={styles.sample}
                onClick={() => replace(SAMPLE_SVG)}
              >
                Try sample
              </button>
            </div>
          ) : error ? (
            <span className={styles.error} role="alert">
              {error}
            </span>
          ) : (
            url && (
              <img
                className={styles.image}
                src={url}
                alt="SVG preview"
                draggable={false}
                style={
                  natural
                    ? {
                        width: (natural.width * scale) / 100,
                        height: (natural.height * scale) / 100,
                      }
                    : { visibility: "hidden" }
                }
                onLoad={(e) => {
                  const { naturalWidth: width, naturalHeight: height } =
                    e.currentTarget;
                  if (width && height) setNatural({ width, height });
                  else setFailed(true);
                }}
                onError={() => setFailed(true)}
              />
            )
          )}
        </div>
        {ready && blob && (
          <div className={styles.meta}>
            {name && (
              <span className={styles.name} title={name}>
                {name}
              </span>
            )}
            {width && height && (
              <span>
                {[width, height].every((v) => /^\d+(\.\d+)?(px)?$/.test(v))
                  ? width.replace(/px$/, "") +
                    " × " +
                    height.replace(/px$/, "") +
                    " px"
                  : width + " × " + height}
              </span>
            )}
            {viewBox && <span>viewBox {viewBox}</span>}
            <span>
              {blob.size < 1024
                ? blob.size + " B"
                : (blob.size / 1024).toFixed(1) + " KB"}
            </span>
            {hasAnimation(code) && (
              <span className={styles.badge}>
                <PlayIcon size={12} /> Animated
              </span>
            )}
          </div>
        )}
        {message && <span role="status">{message}</span>}
      </div>
      <div>
        <div className={styles.header}>
          <label htmlFor="svg-code" className={shared.label}>
            SVG code
          </label>
          <div className={styles.actions}>
            {code && <button onClick={() => replace("")}>Clear</button>}
            <button disabled={!code} onClick={copy}>
              {copied ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
              {copied ? "Copied" : "Copy"}
            </button>
            <button disabled={!blob || !url} onClick={download}>
              <DownloadSimpleIcon size={15} />
              Download
            </button>
          </div>
        </div>
        <textarea
          id="svg-code"
          className={styles.editor}
          ref={editor}
          spellCheck={false}
          placeholder="Paste SVG code here"
          rows={8}
          value={code}
          onChange={(e) => {
            pending.current++;
            setCode(e.target.value);
            setMessage("");
            setCopied(false);
            if (!e.target.value) {
              setName("");
              setZoom(null);
            }
          }}
        />
      </div>
    </div>
  );
}
