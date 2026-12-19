import { useEffect, useRef, useState } from "react";
import { ImageIcon } from "@phosphor-icons/react/dist/ssr/Image";
import { CameraIcon } from "@phosphor-icons/react/dist/ssr/Camera";
import { QrCodeIcon } from "@phosphor-icons/react/dist/ssr/QrCode";
import { UploadSimpleIcon } from "@phosphor-icons/react/dist/ssr/UploadSimple";
import { useFileDrop } from "../../hooks/useFileDrop";
import shared from "../ui/Shared.module.css";
import s from "./QrCodeScannerApp.module.css";
import CameraScanner from "./CameraScanner";
import ScanResult from "./ScanResult";
import { scanFile, type Scan } from "./scanner";

function ImageScanner({ onScan }: { onScan: (scan: Scan) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const active = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  async function read(files: File[]) {
    if (busy || !files.length) return;
    setError("");
    setBusy(true);
    try {
      const scan = await scanFile(files[0]);
      if (active.current) onScan(scan);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to scan this image.");
    } finally {
      setBusy(false);
    }
  }
  const drop = useFileDrop(read, busy);
  useEffect(() => {
    function paste(event: ClipboardEvent) {
      const file = event.clipboardData?.files[0];
      if (file) {
        event.preventDefault();
        void read([file]);
      }
    }
    document.addEventListener("paste", paste);
    return () => document.removeEventListener("paste", paste);
  });
  return (
    <>
      <input
        ref={input}
        type="file"
        hidden
        aria-label="QR code image"
        accept="image/png,image/jpeg,image/webp,image/bmp"
        onChange={drop.handleFileInputChange}
      />
      <div
        className={shared.dropZone + " " + s.zone}
        data-dragging={drop.isDragging}
        onDrop={drop.handleDrop}
        onDragOver={drop.handleDragOver}
        onDragLeave={drop.handleDragLeave}
        onClick={() => !busy && input.current?.click()}
      >
        <div className={s.mark}>
          <QrCodeIcon size={48} weight="duotone" />
        </div>
        <h2>
          {drop.isDragging ? "Drop to scan" : "Drop a QR code image here"}
        </h2>
        <p>or paste a screenshot from your clipboard</p>
        <button className={s.primary} disabled={busy}>
          <UploadSimpleIcon size={18} />
          {busy ? "Scanning…" : "Browse images"}
        </button>
        <small>PNG, JPEG, WebP or BMP</small>
        {error && <p role="alert">{error}</p>}
      </div>
    </>
  );
}

export default function QrCodeScannerApp() {
  const [camera, setCamera] = useState(false);
  const [result, setResult] = useState<Scan | null>(null);
  return (
    <section className={s.workspace} aria-label="QR code scanner">
      {result ? (
        <ScanResult scan={result} reset={() => setResult(null)} />
      ) : (
        <>
          <div className={s.modes}>
            <button aria-pressed={!camera} onClick={() => setCamera(false)}>
              <ImageIcon size={19} />
              Image
            </button>
            <button aria-pressed={camera} onClick={() => setCamera(true)}>
              <CameraIcon size={19} />
              Camera
            </button>
          </div>
          {camera ? (
            <CameraScanner onScan={setResult} />
          ) : (
            <ImageScanner onScan={setResult} />
          )}
        </>
      )}
      <div className={s.foot}>
        <a href="/tools/qr-code-generator/">Create a QR code</a>
      </div>
    </section>
  );
}
