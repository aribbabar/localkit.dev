import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react/dist/ssr/ArrowCounterClockwise";
import { ClipboardTextIcon } from "@phosphor-icons/react/dist/ssr/ClipboardText";
import { ArrowRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import { UploadSimpleIcon } from "@phosphor-icons/react/dist/ssr/UploadSimple";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import shared from "../ui/Shared.module.css";
import { useRestorePreferences } from "../../hooks/useRestorePreferences";
import { useEffect, useRef, useState } from "react";
import {
  DEFAULT_QR_CODE_GENERATOR_DATA,
  DEFAULT_QR_CODE_GENERATOR_PREFERENCES,
  loadQrCodeGeneratorPreferences,
  saveQrCodeGeneratorPreferences,
  type QrCodeGeneratorPreferences,
  type QrCornerDotType,
  type QrCornerSquareType,
  type QrDotType,
  type QrErrorCorrectionLevel,
  type QrExportExtension,
} from "./preferences";
import styles from "./QrCodeGenerator.module.css";

type QrCodeStylingInstance = {
  append: (container: HTMLElement) => void;
  download: (options: {
    name?: string;
    extension?: QrExportExtension;
  }) => Promise<void>;
};

const DOT_OPTIONS: Array<{ value: QrDotType; label: string }> = [
  { value: "rounded", label: "Rounded" },
  { value: "dots", label: "Dots" },
  { value: "classy", label: "Classy" },
  { value: "classy-rounded", label: "Classy round" },
  { value: "square", label: "Square" },
  { value: "extra-rounded", label: "Extra round" },
];

const CORNER_SQUARE_OPTIONS: Array<{
  value: QrCornerSquareType;
  label: string;
}> = [
  { value: "extra-rounded", label: "Extra round" },
  { value: "rounded", label: "Rounded" },
  { value: "dot", label: "Dot" },
  { value: "square", label: "Square" },
  { value: "classy", label: "Classy" },
  { value: "classy-rounded", label: "Classy round" },
];

const CORNER_DOT_OPTIONS: Array<{ value: QrCornerDotType; label: string }> = [
  { value: "dot", label: "Dot" },
  { value: "rounded", label: "Rounded" },
  { value: "square", label: "Square" },
  { value: "dots", label: "Dots" },
  { value: "classy", label: "Classy" },
  { value: "classy-rounded", label: "Classy round" },
];

const ERROR_CORRECTION_OPTIONS: Array<{
  value: QrErrorCorrectionLevel;
  label: string;
  detail: string;
}> = [
  { value: "L", label: "Low", detail: "7%" },
  { value: "M", label: "Medium", detail: "15%" },
  { value: "Q", label: "Quartile", detail: "25%" },
  { value: "H", label: "High", detail: "30%" },
];

const EXPORT_OPTIONS: Array<{ value: QrExportExtension; label: string }> = [
  { value: "png", label: "PNG" },
  { value: "svg", label: "SVG" },
  { value: "webp", label: "WebP" },
  { value: "jpeg", label: "JPEG" },
];

export default function QrCodeGeneratorApp() {
  const savedPreferences = DEFAULT_QR_CODE_GENERATOR_PREFERENCES;
  const [data, setData] = useState(DEFAULT_QR_CODE_GENERATOR_DATA);
  const [preferences, setPreferences] = useState(savedPreferences);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [status, setStatus] = useState("");
  const [view, setView] = useState("Quick");
  const [pasteError, setPasteError] = useState(false);
  const [logoUrl, setLogoUrl] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const qrRef = useRef<QrCodeStylingInstance | null>(null);

  const logoSource = logoFile || preferences.imageUrl.trim();
  const [logo, setLogo] = useState<{
    source: string | File;
    url: string;
  } | null>(null);
  useEffect(() => {
    if (!logoSource) return;
    const controller = new AbortController();
    let url = "";
    async function loadLogo() {
      try {
        let blob: Blob;
        if (typeof logoSource === "string") {
          if (!/^https?:\/\//i.test(logoSource)) throw new Error("Invalid URL");
          const response = await fetch(logoSource, {
            signal: controller.signal,
            credentials: "omit",
            referrerPolicy: "no-referrer",
          });
          if (!response.ok) throw new Error("Logo unavailable");
          blob = await response.blob();
        } else {
          blob = logoSource;
        }
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(blob);
        const image = new Image();
        image.src = url;
        await image.decode();
        if (!controller.signal.aborted) setLogo({ source: logoSource, url });
      } catch {
        if (!controller.signal.aborted)
          setLogo({ source: logoSource, url: "" });
      }
    }
    loadLogo();
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
      setLogo(null);
    };
  }, [logoSource]);

  const preferencesReady = useRestorePreferences(
    loadQrCodeGeneratorPreferences,
    (value) => {
      setPreferences(value);
      setLogoUrl(value.imageUrl);
    },
  );
  useEffect(() => {
    if (!preferencesReady) return;
    saveQrCodeGeneratorPreferences(preferences);
  }, [preferencesReady, preferences]);

  useEffect(() => {
    let cancelled = false;

    async function renderQrCode() {
      const container = previewRef.current;
      if (!container) return;

      setIsReady(false);
      setStatus("");
      container.replaceChildren();
      qrRef.current = null;
      if (!data.trim()) {
        setStatus("Enter a link or text.");
        return;
      }
      if (preferences.margin * 2 >= preferences.size) {
        setStatus("Reduce the margin or increase the size.");
        return;
      }
      try {
        const { default: QRCodeStyling } = await import("qr-code-styling");
        if (cancelled) return;

        if (logoSource) {
          if (logo?.source !== logoSource) return;
          if (!logo.url) {
            setStatus(
              "Could not load the logo. Replace or remove it in Customize.",
            );
            return;
          }
        }
        const qrCode = new QRCodeStyling({
          width: preferences.size,
          height: preferences.size,
          type: "svg",
          shape: preferences.shape,
          data: data.trim(),
          image: logoSource ? logo?.url : undefined,
          margin: preferences.margin,
          qrOptions: {
            errorCorrectionLevel: preferences.errorCorrectionLevel,
          },
          dotsOptions: {
            color: preferences.dotColor,
            type: preferences.dotType,
          },
          cornersSquareOptions: {
            color: preferences.cornerSquareColor,
            type: preferences.cornerSquareType,
          },
          cornersDotOptions: {
            color: preferences.cornerDotColor,
            type: preferences.cornerDotType,
          },
          backgroundOptions: {
            color: preferences.backgroundColor,
          },
          imageOptions: {
            crossOrigin: "anonymous",
            hideBackgroundDots: preferences.hideBackgroundDots,
            imageSize: preferences.imageSize,
            margin: preferences.imageMargin,
            saveAsBlob: true,
          },
        });

        if (logoSource) await qrCode.getRawData("svg");
        if (cancelled) return;
        qrCode.append(container);
        qrRef.current = qrCode;
        setIsReady(true);
      } catch {
        if (!cancelled) {
          setStatus("Could not render the QR code with these settings.");
        }
      }
    }

    renderQrCode();

    return () => {
      cancelled = true;
    };
  }, [data, logoSource, preferences, logo]);

  function updatePreference<K extends keyof QrCodeGeneratorPreferences>(
    key: K,
    value: QrCodeGeneratorPreferences[K],
  ) {
    setPreferences((previous) => ({
      ...previous,
      [key]: value,
    }));
  }

  function resetToDefaults() {
    setData(DEFAULT_QR_CODE_GENERATOR_DATA);
    setPreferences(DEFAULT_QR_CODE_GENERATOR_PREFERENCES);
    setLogoFile(null);
    setLogoUrl("");
    setPasteError(false);
    setView("Quick");
    setStatus("");
  }

  async function downloadQrCode() {
    if (!qrRef.current || !isReady) return;
    setStatus("");
    try {
      await qrRef.current.download({
        name: "localkit-qr-code",
        extension: preferences.exportExtension,
      });
    } catch {
      setStatus("Download failed. Try removing the logo or using PNG.");
    }
  }

  return (
    <div className={styles.workspace}>
      <div className={shared.toolbar}>
        <div role="group" aria-label="QR settings" className={shared.segments}>
          {["Quick", "Customize"].map((mode) => (
            <button
              key={mode}
              className={styles.choice}
              aria-pressed={mode === view}
              onClick={() => setView(mode)}
            >
              {mode}
            </button>
          ))}
        </div>
        <button className={styles.action} onClick={resetToDefaults}>
          <ArrowCounterClockwiseIcon size={16} />
          Reset
        </button>
      </div>
      <div className={styles.layout}>
        <div className={styles.controls}>
          <div className={styles.field}>
            <div className={shared.toolbar}>
              <label htmlFor="qr-data" className={shared.label}>
                Link or text
              </label>
              <button
                className={styles.action}
                onClick={async () => {
                  try {
                    const text = await navigator.clipboard.readText();
                    if (text) setData(text);
                    setPasteError(false);
                  } catch {
                    setPasteError(true);
                  }
                  document.getElementById("qr-data")?.focus();
                }}
              >
                <ClipboardTextIcon size={15} />
                Paste
              </button>
            </div>
            <textarea
              id="qr-data"
              className={shared.input}
              value={data}
              rows={2}
              placeholder="Enter a link or text"
              spellCheck={false}
              onChange={(e) => {
                setData(e.target.value);
                setPasteError(false);
              }}
            />
            {pasteError && (
              <span role="status">Paste directly into the text field.</span>
            )}
          </div>
          <div className={styles.settings}>
            {view === "Quick" ? (
              <>
                <div className={styles.pair}>
                  <NumberSlider
                    label="Size"
                    min={160}
                    max={720}
                    suffix="px"
                    value={preferences.size}
                    onChange={(v) => updatePreference("size", v)}
                  />
                  <NumberSlider
                    label="Margin"
                    min={0}
                    max={80}
                    suffix="px"
                    value={preferences.margin}
                    onChange={(v) => updatePreference("margin", v)}
                  />
                </div>
                <Choices
                  label="Error correction"
                  options={ERROR_CORRECTION_OPTIONS}
                  value={preferences.errorCorrectionLevel}
                  change={(v) => updatePreference("errorCorrectionLevel", v)}
                />
                <div className={styles.quickStyle}>
                  <Choices
                    label="Shape"
                    options={[
                      { value: "square", label: "Square" },
                      { value: "circle", label: "Circle" },
                    ]}
                    value={preferences.shape}
                    change={(v) => updatePreference("shape", v)}
                  />
                  <div className={styles.pair}>
                    <ColorInput
                      label="Foreground"
                      value={preferences.dotColor}
                      onChange={(color) =>
                        setPreferences((previous) => ({
                          ...previous,
                          dotColor: color,
                          cornerSquareColor: color,
                          cornerDotColor: color,
                        }))
                      }
                    />
                    <ColorInput
                      label="Background"
                      value={preferences.backgroundColor}
                      onChange={(v) => updatePreference("backgroundColor", v)}
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                {(
                  [
                    ["Dots", "dotType", "dotColor", DOT_OPTIONS],
                    [
                      "Corner frame",
                      "cornerSquareType",
                      "cornerSquareColor",
                      CORNER_SQUARE_OPTIONS,
                    ],
                    [
                      "Corner center",
                      "cornerDotType",
                      "cornerDotColor",
                      CORNER_DOT_OPTIONS,
                    ],
                  ] as const
                ).map(([label, key, color, options]) => (
                  <div key={key} className={styles.styleRow}>
                    <div className={shared.label}>{label}</div>
                    <div
                      className={styles.icons}
                      role="group"
                      aria-label={label}
                    >
                      {options.map(({ value, label: name }) => (
                        <button
                          className={styles.choice}
                          key={value}
                          title={name}
                          aria-label={name}
                          aria-pressed={preferences[key] === value}
                          onClick={() => updatePreference(key, value)}
                        >
                          <ShapeIcon kind={key} value={value} />
                        </button>
                      ))}
                    </div>
                    <ColorInput
                      compact
                      label={label}
                      value={preferences[color]}
                      onChange={(v) => updatePreference(color, v)}
                    />
                  </div>
                ))}
                <div className={styles.logoRow}>
                  <ColorInput
                    label="Background"
                    value={preferences.backgroundColor}
                    onChange={(v) => updatePreference("backgroundColor", v)}
                  />
                  <div className={styles.field}>
                    <div className={shared.toolbar}>
                      <span className={shared.label}>Center logo</span>
                      {logoSource && (
                        <button
                          className={styles.action}
                          onClick={() => {
                            setLogoFile(null);
                            updatePreference("imageUrl", "");
                            setLogoUrl("");
                          }}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <div className={shared.inline}>
                      <input
                        hidden
                        ref={fileRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            setLogoFile(file);
                            setLogoUrl("");
                            updatePreference("imageUrl", "");
                          }
                          e.target.value = "";
                        }}
                      />
                      <button
                        className={styles.upload}
                        onClick={() => fileRef.current?.click()}
                      >
                        <UploadSimpleIcon size={16} />
                        {logoFile ? "Replace" : "Upload"}
                      </button>
                      <form
                        className={styles.url}
                        onSubmit={(e) => {
                          e.preventDefault();
                          setLogoFile(null);
                          updatePreference("imageUrl", logoUrl.trim());
                        }}
                      >
                        <input
                          aria-label="Logo URL"
                          type="url"
                          required
                          pattern="https?://.+"
                          placeholder="Logo URL"
                          className={shared.input}
                          value={logoUrl}
                          onChange={(e) => setLogoUrl(e.target.value)}
                        />
                        <button
                          title="Apply logo URL"
                          aria-label="Apply logo URL"
                          disabled={!logoUrl.trim()}
                        >
                          <ArrowRightIcon size={16} />
                        </button>
                      </form>
                    </div>
                  </div>
                </div>
                {logoSource && (
                  <>
                    <div className={styles.pair}>
                      <NumberSlider
                        label="Logo size"
                        min={10}
                        max={50}
                        suffix="%"
                        value={Math.round(preferences.imageSize * 100)}
                        onChange={(v) => updatePreference("imageSize", v / 100)}
                      />
                      <NumberSlider
                        label="Logo margin"
                        min={0}
                        max={40}
                        suffix="px"
                        value={preferences.imageMargin}
                        onChange={(v) => updatePreference("imageMargin", v)}
                      />
                    </div>
                    <label className={shared.inline}>
                      <input
                        type="checkbox"
                        checked={preferences.hideBackgroundDots}
                        onChange={(e) =>
                          updatePreference(
                            "hideBackgroundDots",
                            e.target.checked,
                          )
                        }
                      />
                      Hide dots under logo
                    </label>
                  </>
                )}
              </>
            )}
          </div>
        </div>
        <section aria-label="QR preview" className={styles.preview}>
          <div className={shared.toolbar}>
            <span className={shared.label}>Live preview</span>
            <span className={styles.value}>
              {preferences.size} × {preferences.size} px
            </span>
          </div>
          <div className={styles.stage}>
            <div aria-live="polite" ref={previewRef} className={styles.code} />
            {!isReady && <span role="status">{status || "Generating…"}</span>}
          </div>
          <div className={styles.downloads}>
            <select
              aria-label="File type"
              className={shared.select}
              value={preferences.exportExtension}
              onChange={(e) =>
                updatePreference(
                  "exportExtension",
                  e.target.value as QrExportExtension,
                )
              }
            >
              {EXPORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <button
              className={styles.download}
              disabled={!isReady}
              onClick={downloadQrCode}
            >
              <DownloadSimpleIcon size={18} />
              Download
            </button>
          </div>
          {isReady && status && <span role="status">{status}</span>}
        </section>
      </div>
    </div>
  );
}

function Choices<T extends string>({
  label,
  options,
  value,
  change,
}: {
  label: string;
  options: Array<{ value: T; label: string; detail?: string }>;
  value: T;
  change: (v: T) => void;
}) {
  return (
    <div className={styles.field}>
      <span className={shared.label}>{label}</span>
      <div className={styles.choices} role="group" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.value}
            className={styles.choice}
            aria-pressed={option.value === value}
            onClick={() => change(option.value)}
          >
            {option.detail ? (
              <>
                <span className={styles.long}>{option.label}</span>
                <span className={styles.short}>{option.value}</span>
                <span className={styles.detail}>{option.detail}</span>
              </>
            ) : (
              option.label
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

function ShapeIcon({ kind, value }: { kind: string; value: QrCornerDotType }) {
  return (
    <span
      aria-hidden="true"
      className={styles.symbol}
      data-kind={kind}
      data-shape={value}
    >
      {Array.from(
        { length: kind === "dotType" ? 4 : value === "dots" ? 9 : 1 },
        (_, i) => (
          <i key={i} />
        ),
      )}
    </span>
  );
}

function NumberSlider({
  label,
  max,
  min,
  onChange,
  suffix,
  value,
}: {
  label: string;
  max: number;
  min: number;
  onChange: (value: number) => void;
  suffix: string;
  value: number;
}) {
  return (
    <label className={styles.field}>
      <span className={shared.toolbar}>
        <span className={shared.label}>{label}</span>
        <span className={styles.value}>
          {value}
          {suffix}
        </span>
      </span>
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(e.target.valueAsNumber)}
      />
    </label>
  );
}

function ColorInput({
  label,
  onChange,
  value,
  compact,
}: {
  label: string;
  onChange: (value: string) => void;
  value: string;
  compact?: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <div className={styles.field}>
      {!compact && <span className={shared.label}>{label}</span>}
      <div className={styles.color}>
        <input
          aria-label={label + " color picker"}
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <input
          aria-label={label + " hex value"}
          type="text"
          value={draft ?? value}
          maxLength={7}
          spellCheck={false}
          onChange={(e) => {
            const next = e.target.value;
            setDraft(next);
            if (/^#?[0-9a-f]{6}$/i.test(next))
              onChange(next.startsWith("#") ? next : "#" + next);
          }}
          onBlur={() => setDraft(null)}
        />
      </div>
    </div>
  );
}
