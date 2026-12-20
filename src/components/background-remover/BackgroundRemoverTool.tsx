import { Button } from "../ui/Button";
import buttons from "../ui/Button.module.css";
import { useEffect, useRef, useState } from "react";
import { useFileDrop } from "../../hooks/useFileDrop";
import { useObjectUrl } from "../../hooks/useObjectUrl";
import { useToolError } from "../../hooks/useToolError";
import ImageDropZone from "../ui/ImageDropZone";
import { PreviewBackground, type BgMode } from "../ui/PreviewBackground";
import surface from "../ui/PreviewBackground.module.css";
import styles from "./BackgroundRemoverTool.module.css";
import type { Reply } from "./remove.worker";

export default function BackgroundRemoverTool() {
  const picker = useRef<HTMLInputElement>(null);
  const worker = useRef<Worker | null>(null);
  const [file, setFile] = useState<File>();
  const [result, setResult] = useState<Blob>();
  const [status, setStatus] = useState("");
  const [split, setSplit] = useState(0);
  const [bg, setBg] = useState<BgMode>("checker");
  const original = useObjectUrl(file);
  const output = useObjectUrl(result);
  const { errorNotice, reportError } = useToolError();

  function reset() {
    if (!result) {
      worker.current?.terminate();
      worker.current = null;
    }
    setFile(undefined);
    setResult(undefined);
    setStatus("");
    setSplit(0);
  }
  function start([image]: File[]) {
    if (!image || file) return;
    if (!/^image\/(jpeg|png|webp|avif)$/.test(image.type)) {
      reportError("Choose a JPG, PNG, WebP or AVIF image.");
      return;
    }
    reportError("");
    setFile(image);
    setStatus("Preparing image…");
    const engine = (worker.current ??= new Worker(
      new URL("./remove.worker.ts", import.meta.url),
      { type: "module" },
    ));
    engine.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (engine !== worker.current) return;
      if ("status" in data) setStatus(data.status);
      else if ("result" in data) {
        setResult(data.result);
        setStatus("");
      } else {
        reset();
        reportError(data.error);
      }
    };
    engine.onerror = () => {
      if (engine === worker.current) {
        reset();
        reportError(
          "Couldn’t start the image processor. Reload and try again.",
        );
      }
    };
    engine.postMessage(image);
  }
  const drop = useFileDrop(start, !!file);
  useEffect(() => () => worker.current?.terminate(), []);
  useEffect(() => {
    function paste(event: ClipboardEvent) {
      const image = event.clipboardData?.files[0];
      if (image) start([image]);
    }
    window.addEventListener("paste", paste);
    return () => window.removeEventListener("paste", paste);
  });
  return (
    <div
      className={styles.tool}
      onDragOver={drop.handleDragOver}
      onDragLeave={drop.handleDragLeave}
      onDrop={drop.handleDrop}
    >
      <input
        hidden
        type="file"
        ref={picker}
        accept="image/png,image/jpeg,image/webp,image/avif"
        onChange={drop.handleFileInputChange}
      />
      {errorNotice}
      {!file ? (
        <>
          <ImageDropZone
            dragging={drop.isDragging}
            subject="an image"
            formats="JPG, PNG, WebP or AVIF · Paste from clipboard"
            onBrowse={() => picker.current?.click()}
          />
          <p>
            Photos stay on your device. The first use downloads a 44 MB AI model
            and its browser runtime.
          </p>
        </>
      ) : (
        <>
          <div className={styles.bar}>
            <Button variant="clear" onClick={reset}>
              {result ? "New image" : "Cancel"}
            </Button>
            {status && <span role="status">{status}</span>}
            {output && (
              <>
                <PreviewBackground value={bg} onChange={setBg} />
                <a
                  className={buttons.secondaryButton}
                  href={output}
                  download={file.name.replace(/\.[^.]+$/, "") + "-cutout.png"}
                >
                  Download PNG
                </a>
              </>
            )}
          </div>
          {original && (
            <div
              className={styles.preview + " " + surface.surface}
              data-bg={bg}
            >
              <img
                src={output || original}
                alt={output ? "Background removed" : "Original photo"}
              />
              {output && (
                <>
                  <img
                    src={original}
                    alt=""
                    style={{ clipPath: "inset(0 " + (100 - split) + "% 0 0)" }}
                  />
                  <div
                    className={styles.divider}
                    style={{ left: split + "%" }}
                    hidden={!split || split === 100}
                  />
                </>
              )}
            </div>
          )}
          {output && (
            <label className={styles.compare}>
              Cutout
              <input
                type="range"
                aria-label="Show original image"
                value={split}
                onChange={(e) => setSplit(e.target.valueAsNumber)}
              />
              Original
            </label>
          )}
        </>
      )}
    </div>
  );
}
