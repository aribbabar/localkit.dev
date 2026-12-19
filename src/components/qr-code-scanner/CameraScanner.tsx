import { useEffect, useRef, useState } from "react";
import { CameraIcon } from "@phosphor-icons/react/dist/ssr/Camera";
import { CameraRotateIcon } from "@phosphor-icons/react/dist/ssr/CameraRotate";
import { capture, snapshot, type Scan } from "./scanner";
import s from "./QrCodeScannerApp.module.css";

export default function CameraScanner({
  onScan,
}: {
  onScan: (scan: Scan) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [device, setDevice] = useState<string | null>(null);
  const [next, setNext] = useState("");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (device === null) return;
    const player = video.current!;
    let cancelled = false;
    let stream: MediaStream | undefined;
    let worker: Worker | undefined;
    let timer: number;
    function stop() {
      setDevice(null);
    }
    function hide() {
      if (document.hidden) stop();
    }
    function fail(message: string) {
      if (!cancelled) {
        setError(message);
        stop();
      }
    }
    async function start() {
      if (!navigator.mediaDevices?.getUserMedia)
        return fail(
          "Camera access is unavailable. Use HTTPS or scan an image instead.",
        );
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: device
            ? { deviceId: { exact: device } }
            : { facingMode: { ideal: "environment" } },
        });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        const track = stream.getVideoTracks()[0];
        track.onended = () =>
          fail("Camera disconnected. Try starting it again.");
        player.srcObject = stream;
        await player.play();
        if (cancelled) return;
        setReady(true);
        const cameras = (
          await navigator.mediaDevices.enumerateDevices()
        ).filter((d) => d.kind === "videoinput");
        if (cancelled) return;
        const index = cameras.findIndex(
          (d) => d.deviceId === track.getSettings().deviceId,
        );
        if (cameras.length > 1)
          setNext(cameras[(index + 1) % cameras.length].deviceId);
        const { default: Scanner } = await import("qr-scanner");
        const engine = await Scanner.createQrEngine();
        if (engine instanceof Worker) worker = engine;
        if (cancelled) {
          worker?.terminate();
          return;
        }
        async function frame() {
          if (cancelled) return;
          try {
            const canvas = capture(player, 960);
            const result = await Scanner.scanImage(canvas, {
              qrEngine: engine,
              returnDetailedScanResult: true,
            });
            if (!cancelled) onScan(snapshot(canvas, result));
          } catch (err) {
            if (cancelled) return;
            if (err !== Scanner.NO_QR_CODE_FOUND)
              return fail(
                "Couldn’t scan the camera feed. Try an image instead.",
              );
            timer = window.setTimeout(frame, 120);
          }
        }
        void frame();
      } catch (err) {
        const name = err instanceof Error ? err.name : "";
        fail(
          name === "NotAllowedError"
            ? "Camera access denied. Allow camera access in your browser or choose Image."
            : name === "NotFoundError"
              ? "No camera found. Choose Image to scan a file."
              : "Couldn’t start the camera. Close other apps using it and try again.",
        );
      }
    }
    void start();
    window.addEventListener("pagehide", stop);
    document.addEventListener("visibilitychange", hide);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      worker?.terminate();
      stream?.getTracks().forEach((track) => track.stop());
      player.srcObject = null;
      setReady(false);
      setNext("");
      window.removeEventListener("pagehide", stop);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [device, onScan]);
  return device === null ? (
    <div className={s.zone}>
      <CameraIcon size={56} weight="duotone" />
      <h2>Scan with your camera</h2>
      <p>Allow camera access, then center the code in the frame.</p>
      <button
        className={s.primary}
        onClick={() => {
          setError("");
          setDevice("");
        }}
      >
        Start camera
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  ) : (
    <div className={s.live}>
      <video ref={video} muted playsInline aria-label="Live camera preview" />
      <div className={s.frame} />
      <div className={s.controls}>
        {!ready && <span role="status">Waiting for camera…</span>}
        {next && (
          <button className={s.button} onClick={() => setDevice(next)}>
            <CameraRotateIcon size={18} />
            Switch camera
          </button>
        )}
        <button className={s.button} onClick={() => setDevice(null)}>
          Stop camera
        </button>
      </div>
    </div>
  );
}
