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
  type QrShape,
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

const segmentedButtonClass = (active: boolean) =>
  [styles.segment, active ? styles.active : styles.inactive].join(" ");

export default function QrCodeGeneratorApp() {
  const savedPreferences = DEFAULT_QR_CODE_GENERATOR_PREFERENCES;
  const [data, setData] = useState(DEFAULT_QR_CODE_GENERATOR_DATA);
  const [preferences, setPreferences] = useState(savedPreferences);
  const [uploadedImageUrl, setUploadedImageUrl] = useState("");
  const [isReady, setIsReady] = useState(false);
  const [status, setStatus] = useState("Style preferences save automatically.");
  const previewRef = useRef<HTMLDivElement>(null);
  const qrRef = useRef<QrCodeStylingInstance | null>(null);

  const effectiveImageUrl = uploadedImageUrl || preferences.imageUrl.trim();

  const preferencesReady = useRestorePreferences(
    loadQrCodeGeneratorPreferences,
    (value) => {
      setPreferences(value);
    },
  );
  useEffect(() => {
    if (!preferencesReady) return;
    saveQrCodeGeneratorPreferences(preferences);
  }, [preferencesReady, preferences]);

  useEffect(() => {
    return () => {
      if (uploadedImageUrl) URL.revokeObjectURL(uploadedImageUrl);
    };
  }, [uploadedImageUrl]);

  useEffect(() => {
    let cancelled = false;

    async function renderQrCode() {
      const container = previewRef.current;
      if (!container) return;

      setIsReady(false);
      try {
        const { default: QRCodeStyling } = await import("qr-code-styling");
        if (cancelled) return;

        container.replaceChildren();
        const qrCode = new QRCodeStyling({
          width: preferences.size,
          height: preferences.size,
          type: "svg",
          shape: preferences.shape,
          data: data.trim() || " ",
          image: effectiveImageUrl || undefined,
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
            saveAsBlob: Boolean(uploadedImageUrl),
          },
        });

        qrCode.append(container);
        Array.from(container.children).forEach((child) => {
          child.setAttribute(
            "style",
            "display:block;max-width:100%;height:auto;",
          );
        });

        qrRef.current = qrCode;
        setIsReady(true);
        setStatus("QR code updated.");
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
  }, [data, effectiveImageUrl, preferences, uploadedImageUrl]);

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
    setUploadedImageUrl("");
    setStatus("Defaults restored.");
  }

  function useUploadedLogo(file: File | undefined) {
    if (!file) return;
    const nextUrl = URL.createObjectURL(file);
    setUploadedImageUrl(nextUrl);
    setStatus("Logo added to preview.");
  }

  function removeUploadedLogo() {
    setUploadedImageUrl("");
    setStatus("Uploaded logo removed.");
  }

  async function downloadQrCode() {
    if (!qrRef.current || !isReady) return;
    setStatus("Preparing download...");
    try {
      await qrRef.current.download({
        name: "localkit-qr-code",
        extension: preferences.exportExtension,
      });
      setStatus(
        `Downloaded ${preferences.exportExtension.toUpperCase()} file.`,
      );
    } catch {
      setStatus("Download failed. Try removing the logo or using PNG.");
    }
  }

  return (
    <div className={styles.layout}>
      {/* Top bar: QR content + shape */}
      <section aria-label="QR content" className={styles.content}>
        <header className={shared.toolbar}>
          <div>
            <p className={styles.eyebrow}>QR content</p>
            <h2 className={styles.title}>Encode text or a URL</h2>
          </div>
          <button
            type="button"
            onClick={resetToDefaults}
            className={styles.reset}
          >
            Reset
          </button>
        </header>

        <div className={styles.fields}>
          <label htmlFor="qr-data" className={shared.label}>
            Data
          </label>
          <textarea
            id="qr-data"
            value={data}
            onChange={(event) => setData(event.target.value)}
            spellCheck={false}
            placeholder="https://example.com or any text"
            className={styles.editor}
          />
        </div>

        <fieldset className={styles.fields}>
          <legend className={shared.label}>Shape</legend>
          <div className={styles.choices}>
            {(
              [
                { value: "square", label: "Square" },
                { value: "circle", label: "Circle" },
              ] satisfies Array<{ value: QrShape; label: string }>
            ).map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => updatePreference("shape", option.value)}
                aria-pressed={preferences.shape === option.value}
                className={segmentedButtonClass(
                  preferences.shape === option.value,
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </fieldset>
      </section>

      {/* Left panel: visual style */}
      <section aria-label="QR style" className={styles.settings}>
        <header>
          <p className={styles.eyebrow}>Style</p>
          <h2 className={styles.title}>Dots, corners &amp; background</h2>
        </header>

        <fieldset className={styles.fields}>
          <legend className={shared.label}>Dots</legend>
          <div className={styles.choices}>
            {DOT_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => updatePreference("dotType", option.value)}
                aria-pressed={preferences.dotType === option.value}
                className={segmentedButtonClass(
                  preferences.dotType === option.value,
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </fieldset>

        <ColorInput
          label="Dot color"
          value={preferences.dotColor}
          onChange={(value) => updatePreference("dotColor", value)}
        />

        <fieldset className={styles.fields}>
          <legend className={shared.label}>Corner square</legend>
          <div className={styles.choices}>
            {CORNER_SQUARE_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() =>
                  updatePreference("cornerSquareType", option.value)
                }
                aria-pressed={preferences.cornerSquareType === option.value}
                className={segmentedButtonClass(
                  preferences.cornerSquareType === option.value,
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </fieldset>

        <ColorInput
          label="Corner square color"
          value={preferences.cornerSquareColor}
          onChange={(value) => updatePreference("cornerSquareColor", value)}
        />

        <fieldset className={styles.fields}>
          <legend className={shared.label}>Corner dot</legend>
          <div className={styles.choices}>
            {CORNER_DOT_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => updatePreference("cornerDotType", option.value)}
                aria-pressed={preferences.cornerDotType === option.value}
                className={segmentedButtonClass(
                  preferences.cornerDotType === option.value,
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </fieldset>

        <ColorInput
          label="Corner dot color"
          value={preferences.cornerDotColor}
          onChange={(value) => updatePreference("cornerDotColor", value)}
        />

        <ColorInput
          label="Background"
          value={preferences.backgroundColor}
          onChange={(value) => updatePreference("backgroundColor", value)}
        />
      </section>

      {/* Center stage: preview + size/margin + error correction */}
      <section aria-label="QR preview" className={styles.preview}>
        <div>
          <div
            ref={previewRef}
            aria-live="polite"
            className={`${styles.stageSurface} ${styles.canvas}`}
          />
          <p className={styles.status}>{status}</p>

          <div className={styles.downloads}>
            <NumberSlider
              label="Size"
              min={160}
              max={720}
              suffix="px"
              value={preferences.size}
              onChange={(value) => updatePreference("size", value)}
            />
            <NumberSlider
              label="Margin"
              min={0}
              max={80}
              suffix="px"
              value={preferences.margin}
              onChange={(value) => updatePreference("margin", value)}
            />
            <fieldset className={styles.fields}>
              <legend className={shared.label}>Error correction</legend>
              <div className={styles.choices}>
                {ERROR_CORRECTION_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() =>
                      updatePreference("errorCorrectionLevel", option.value)
                    }
                    aria-pressed={
                      preferences.errorCorrectionLevel === option.value
                    }
                    className={segmentedButtonClass(
                      preferences.errorCorrectionLevel === option.value,
                    )}
                  >
                    <span>{option.label}</span>
                    <span className={styles.hint}>{option.detail}</span>
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
        </div>
      </section>

      {/* Right panel: logo controls */}
      <section aria-label="Logo options" className={styles.settings}>
        <header>
          <p className={styles.eyebrow}>Logo</p>
          <h2 className={styles.title}>Overlay a brand mark</h2>
        </header>

        <div className={styles.fields}>
          <label htmlFor="logo-url" className={shared.label}>
            Logo URL
          </label>
          <input
            id="logo-url"
            type="url"
            value={preferences.imageUrl}
            onChange={(event) =>
              updatePreference("imageUrl", event.target.value)
            }
            placeholder="https://example.com/logo.svg"
            className={styles.input}
          />
        </div>

        <div className={styles.fields}>
          <label htmlFor="logo-upload" className={shared.label}>
            Upload logo
          </label>
          <input
            id="logo-upload"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={(event) => useUploadedLogo(event.target.files?.[0])}
            className={styles.select}
          />
        </div>

        {uploadedImageUrl && (
          <button
            type="button"
            onClick={removeUploadedLogo}
            className={styles.action}
          >
            Remove uploaded logo
          </button>
        )}

        <NumberSlider
          label="Logo size"
          min={10}
          max={50}
          suffix="%"
          value={Math.round(preferences.imageSize * 100)}
          onChange={(value) => updatePreference("imageSize", value / 100)}
        />

        <NumberSlider
          label="Logo margin"
          min={0}
          max={40}
          suffix="px"
          value={preferences.imageMargin}
          onChange={(value) => updatePreference("imageMargin", value)}
        />

        <ToggleRow
          checked={preferences.hideBackgroundDots}
          label="Hide dots under logo"
          onChange={(checked) =>
            updatePreference("hideBackgroundDots", checked)
          }
        />
      </section>

      {/* Bottom bar: export + download */}
      <section aria-label="Export" className={styles.content}>
        <div className={styles.toolbar}>
          <p className={styles.description}>
            {isReady
              ? `Ready to download as ${preferences.exportExtension.toUpperCase()}.`
              : "Rendering preview..."}
          </p>

          <div className={styles.controls}>
            <fieldset className={styles.group}>
              <legend className={shared.label}>File type</legend>
              <div className={styles.choices}>
                {EXPORT_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() =>
                      updatePreference("exportExtension", option.value)
                    }
                    aria-pressed={preferences.exportExtension === option.value}
                    className={segmentedButtonClass(
                      preferences.exportExtension === option.value,
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </fieldset>

            <button
              type="button"
              onClick={downloadQrCode}
              disabled={!isReady}
              className={styles.button}
            >
              Download QR code
            </button>
          </div>
        </div>
      </section>
    </div>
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
    <div className={styles.fields}>
      <div className={shared.toolbar}>
        <label className={shared.label}>{label}</label>
        <span className={styles.badge}>
          {value}
          {suffix}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className={styles.range}
      />
      <div className={styles.rangeHeader}>
        <span>
          {min}
          {suffix}
        </span>
        <span>
          {max}
          {suffix}
        </span>
      </div>
    </div>
  );
}

function ColorInput({
  label,
  onChange,
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <div className={styles.fields}>
      <label className={shared.label}>{label}</label>
      <span className={styles.colorField}>
        <input
          type="color"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-label={`${label} color picker`}
          className={styles.swatch}
        />
        <input
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          spellCheck={false}
          aria-label={`${label} hex value`}
          className={styles.hex}
        />
      </span>
    </div>
  );
}

function ToggleRow({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`${styles.toggle} ${
        checked ? styles.active : styles.inactive
      }`}
    >
      <span className={styles.label}>{label}</span>
      <span
        aria-hidden="true"
        className={`${styles.track} ${checked ? shared.selected : styles.off}`}
      >
        <span
          className={`${styles.thumb} ${
            checked ? styles.thumbOn : shared.thumbOff
          }`}
        />
      </span>
    </button>
  );
}
