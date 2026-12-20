import { Button } from "../../ui/Button";
import { useState } from "react";
import { ArrowLeftIcon } from "@phosphor-icons/react/dist/ssr/ArrowLeft";
import { ArrowRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import { ArrowClockwiseIcon } from "@phosphor-icons/react/dist/ssr/ArrowClockwise";
import { XIcon } from "@phosphor-icons/react/dist/ssr/X";
import { ImagesIcon } from "@phosphor-icons/react/dist/ssr/Images";
import { useFileDrop } from "../../../hooks/useFileDrop";
import { useToolError } from "../../../hooks/useToolError";
import {
  defaultSettings,
  imageLayout,
  type ImagePage,
  type PageSettings,
} from "../../../lib/pdf-image-layout";
import {
  downloadBlob,
  toDownloadFile,
  type DownloadFile,
} from "../../../lib/files";
import { cancel, imagesToPdf } from "../../../workers/pdf";
import CancelProcessing from "../../CancelProcessing";
import { ActionButton, ProgressBar, ResultsList } from "../shared";
import shared from "../../ui/Shared.module.css";
import pdf from "../shared.module.css";
import styles from "./ImagesToPdf.module.css";

interface Preview extends ImagePage {
  id: string;
  width: number;
  height: number;
  url: string;
}

async function readPreview(file: File): Promise<Preview> {
  if (!/\.(jpe?g|png|webp|bmp)$/i.test(file.name))
    throw new Error("Unsupported format");
  const bitmap = await createImageBitmap(file);
  try {
    const { width, height } = bitmap;
    const scale = Math.min(1, 512 / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return {
      file,
      id: crypto.randomUUID(),
      rotation: 0,
      width,
      height,
      url: canvas.toDataURL("image/webp"),
    };
  } finally {
    bitmap.close();
  }
}

function Sheet({ page, settings }: { page: Preview; settings: PageSettings }) {
  const swap = page.rotation % 180 !== 0;
  const {
    width,
    height,
    margin,
    innerWidth,
    innerHeight,
    drawWidth,
    drawHeight,
  } = imageLayout(
    swap ? page.height : page.width,
    swap ? page.width : page.height,
    settings,
  );
  const w = swap ? drawHeight : drawWidth;
  const h = swap ? drawWidth : drawHeight;
  return (
    <svg
      className={styles.sheet}
      role="img"
      aria-label={page.file.name}
      viewBox={`0 0 ${width} ${height}`}
    >
      <rect width={width} height={height} fill="white" />
      <svg
        x={margin}
        y={margin}
        width={innerWidth}
        height={innerHeight}
        overflow="hidden"
      >
        <image
          href={page.url}
          width={w}
          height={h}
          x={-w / 2}
          y={-h / 2}
          preserveAspectRatio="none"
          transform={`translate(${innerWidth / 2} ${innerHeight / 2}) rotate(${page.rotation})`}
        />
      </svg>
    </svg>
  );
}

const controls = [
  ["size", "Page size", ["Original", "A4", "US Letter"]],
  ["orientation", "Orientation", ["Automatic", "Portrait", "Landscape"]],
  ["margin", "Margins", ["None", "Small", "Medium", "Large"]],
  ["fit", "Image fit", ["Fit", "Fill"]],
] as const;

export default function ImagesToPdf() {
  const [pages, setPages] = useState<Preview[]>([]);
  const [settings, setSettings] = useState(defaultSettings);
  const [name, setName] = useState("images.pdf");
  const [result, setResult] = useState<DownloadFile | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const [target, setTarget] = useState<number | null>(null);
  const [reading, setReading] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  const { reportError, errorNotice } = useToolError();
  const busy = reading || done !== null;
  function reset() {
    setResult(null);
    reportError("");
  }
  function update(next: Preview[]) {
    reset();
    setPages(next);
  }
  const drop = useFileDrop(async (files) => {
    if (!files.length) return;
    setReading(true);
    const added: Preview[] = [];
    const failed: string[] = [];
    for (const file of files) {
      try {
        added.push(await readPreview(file));
      } catch {
        failed.push(file.name);
      }
    }
    update([...pages, ...added]);
    if (failed.length)
      reportError(
        `Could not read ${failed.join(", ")}. Choose a valid JPG, PNG, WebP or BMP image.`,
      );
    setReading(false);
  }, busy);
  function move(from: number, to: number) {
    const next = [...pages];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    update(next);
  }
  async function create() {
    reset();
    setDone(0);
    try {
      const output = await imagesToPdf(
        pages.map(({ file, rotation }) => ({ file, rotation })),
        settings,
        name,
        setDone,
      );
      setResult(toDownloadFile(output));
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      reportError(
        error instanceof Error
          ? error.message
          : "Could not create the PDF. Try again.",
      );
    } finally {
      setDone(null);
    }
  }
  const input = (
    <input
      type="file"
      multiple
      disabled={busy}
      aria-label={pages.length ? "Add images" : "Choose images"}
      accept=".jpg,.jpeg,.png,.webp,.bmp"
      className={shared.fileInput}
      onChange={drop.handleFileInputChange}
    />
  );
  return (
    <div className={shared.sections}>
      {errorNotice}
      {reading && <p role="status">Reading images…</p>}
      {!pages.length ? (
        <label
          className={`${shared.dropZone} ${pdf.drop} ${drop.isDragging ? pdf.dragging : shared.dragIdle}`}
          onDragOver={drop.handleDragOver}
          onDragLeave={drop.handleDragLeave}
          onDrop={drop.handleDrop}
        >
          {input}
          <span className={pdf.uploadBadge}>
            <ImagesIcon aria-hidden className={pdf.uploadIcon} />
          </span>
          <span className={shared.heading}>
            Drop images here or <span className={pdf.accent}>browse</span>
          </span>
          <span className={shared.fileHint}>
            JPG, PNG, WebP or BMP · One image per page
          </span>
        </label>
      ) : (
        <>
          <section
            className={shared.panel}
            data-dropping={drop.isDragging}
            onDragOver={(e) => {
              if (drag === null) drop.handleDragOver(e);
            }}
            onDragLeave={drop.handleDragLeave}
            onDrop={drop.handleDrop}
          >
            <div className={pdf.header}>
              <h2 className={shared.heading}>Pages ({pages.length})</h2>
              <Button
                disabled={busy}
                onClick={() => update([])}
                variant="clear"
              >
                Clear all
              </Button>
              <label className={pdf.add}>{input}Add images</label>
            </div>
            <ol className={styles.pages}>
              {pages.map((page, i) => (
                <li
                  key={page.id}
                  draggable={!busy}
                  data-target={target === i}
                  onDragStart={(e) => {
                    e.dataTransfer.setData("text/plain", page.id);
                    setDrag(i);
                  }}
                  onDragOver={(e) => {
                    if (drag !== null) {
                      e.preventDefault();
                      setTarget(i);
                    }
                  }}
                  onDragEnd={() => {
                    setDrag(null);
                    setTarget(null);
                  }}
                  onDrop={(e) => {
                    if (drag !== null) {
                      e.preventDefault();
                      e.stopPropagation();
                      move(drag, i);
                      setDrag(null);
                      setTarget(null);
                    }
                  }}
                >
                  <Sheet page={page} settings={settings} />
                  <div className={styles.caption}>
                    <strong>{i + 1}</strong>
                    <span className={shared.fileName} title={page.file.name}>
                      {page.file.name}
                    </span>
                  </div>
                  <div className={styles.actions}>
                    <button
                      disabled={busy || !i}
                      aria-label={`Move page ${i + 1} earlier`}
                      onClick={() => move(i, i - 1)}
                    >
                      <ArrowLeftIcon />
                    </button>
                    <button
                      disabled={busy || i === pages.length - 1}
                      aria-label={`Move page ${i + 1} later`}
                      onClick={() => move(i, i + 1)}
                    >
                      <ArrowRightIcon />
                    </button>
                    <button
                      disabled={busy}
                      aria-label={`Rotate page ${i + 1} clockwise`}
                      onClick={() =>
                        update(
                          pages.map((p) =>
                            p === page
                              ? { ...p, rotation: (p.rotation + 90) % 360 }
                              : p,
                          ),
                        )
                      }
                    >
                      <ArrowClockwiseIcon />
                    </button>
                    <button
                      disabled={busy}
                      aria-label={`Remove page ${i + 1}`}
                      onClick={() => update(pages.filter((p) => p !== page))}
                    >
                      <XIcon />
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          </section>
          <div className={shared.panel}>
            <div className={styles.options}>
              {controls.map(([key, label, choices]) => (
                <label key={key}>
                  {label}
                  <select
                    className={shared.select}
                    disabled={busy}
                    value={settings[key]}
                    onChange={(e) => {
                      reset();
                      setSettings({ ...settings, [key]: e.target.value });
                    }}
                  >
                    {choices.map((choice) => (
                      <option key={choice}>{choice}</option>
                    ))}
                  </select>
                </label>
              ))}
              <label>
                Filename
                <input
                  className={shared.input}
                  disabled={busy}
                  value={name}
                  placeholder="images.pdf"
                  onChange={(e) => {
                    reset();
                    setName(e.target.value);
                  }}
                />
              </label>
            </div>
            {settings.fit === "Fill" && (
              <p className={shared.microcopy}>
                Fill crops edges to cover the area inside the margins.
              </p>
            )}
          </div>
          {result ? (
            <ResultsList
              files={[result]}
              onDownload={() => downloadBlob(result.blob, result.name)}
            />
          ) : (
            <ActionButton
              label="Create PDF"
              loadingLabel="Creating PDF…"
              loading={done !== null}
              disabled={busy}
              onClick={create}
            />
          )}
          {done !== null && (
            <>
              <CancelProcessing cancel={cancel} />
              <ProgressBar
                done={done}
                total={pages.length}
                label="Creating PDF…"
              />
            </>
          )}
        </>
      )}
    </div>
  );
}
