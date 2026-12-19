import { useState } from "react";
import { CopyIcon } from "@phosphor-icons/react/dist/ssr/Copy";
import { CheckCircleIcon } from "@phosphor-icons/react/dist/ssr/CheckCircle";
import { parseQrContent } from "../../lib/qr-content";
import type { Scan } from "./scanner";
import s from "./QrCodeScannerApp.module.css";

export default function ScanResult({
  scan,
  reset,
}: {
  scan: Scan;
  reset: () => void;
}) {
  const { type, fields, action, maskedRaw } = parseQrContent(scan.data);
  const showRaw = fields.length > 1 || fields[0][1] !== scan.data;
  const copyLabel = showRaw ? "raw text" : type === "URL" ? "link" : "text";
  const [reveal, setReveal] = useState(false);
  const [status, setStatus] = useState("");
  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setStatus(label + " copied");
    } catch {
      setStatus("Copy failed. Select the text and copy it manually.");
    }
  }
  return (
    <div className={s.result}>
      <div className={s.preview}>
        <svg
          role="img"
          aria-label="Detected QR code"
          viewBox={"0 0 " + scan.width + " " + scan.height}
        >
          <image href={scan.preview} width={scan.width} height={scan.height} />
          <polygon
            points={scan.cornerPoints.map((p) => p.x + "," + p.y).join(" ")}
            fill="none"
            stroke="var(--color-accent-teal)"
            strokeWidth="3"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
      <div className={s.details}>
        <h2 role="status">
          <CheckCircleIcon weight="fill" size={24} />
          QR code detected
        </h2>
        <dl>
          {fields.map(([label, value], index) => (
            <div key={index}>
              <dt>
                {index === 0 && type !== label ? type + " · " : ""}
                {label}
              </dt>
              <dd dir="auto">
                {label === "Password" && !reveal ? "••••••••" : value}
              </dd>
              {label === "Password" && (
                <div className={s.buttons}>
                  <button onClick={() => setReveal(!reveal)}>
                    {reveal ? "Hide" : "Reveal"} password
                  </button>
                  <button onClick={() => copy(value, label)}>
                    Copy password
                  </button>
                </div>
              )}
            </div>
          ))}
        </dl>
        {showRaw && (
          <div className={s.raw}>
            <h3>Raw text</h3>
            <pre dir="auto">
              {reveal ? scan.data : (maskedRaw ?? scan.data)}
            </pre>
            {!reveal && maskedRaw && maskedRaw !== scan.data && (
              <small>Copying raw text includes the password.</small>
            )}
          </div>
        )}
        <div className={s.buttons}>
          <button
            className={s.primary}
            onClick={() =>
              copy(scan.data, copyLabel[0].toUpperCase() + copyLabel.slice(1))
            }
          >
            <CopyIcon size={17} />
            Copy {copyLabel}
          </button>
          {action && (
            <a
              className={s.button}
              href={action.href}
              target="_blank"
              rel="noreferrer noopener"
            >
              {action.label}
            </a>
          )}
          {type === "Contact" && (
            <a
              className={s.button}
              download="contact.vcf"
              href={
                "data:text/vcard;charset=utf-8," + encodeURIComponent(scan.data)
              }
            >
              Download VCF
            </a>
          )}
        </div>
        {status && <small role="status">{status}</small>}
        <button className={s.button} onClick={reset}>
          Scan another
        </button>
      </div>
    </div>
  );
}
