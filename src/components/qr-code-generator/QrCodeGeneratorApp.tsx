import { RangeField } from "../ui/RangeField";
import { useQrPreview } from "./useQrPreview";
import { Choices, ColorInput, ShapeIcon } from "./QrControls";
import SegmentedControl from "../ui/SegmentedControl";
import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react/dist/ssr/ArrowCounterClockwise";
import { ClipboardTextIcon } from "@phosphor-icons/react/dist/ssr/ClipboardText";
import { ArrowRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import { UploadSimpleIcon } from "@phosphor-icons/react/dist/ssr/UploadSimple";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import shared from "../ui/Shared.module.css";
import { useSavedPreferences } from "../../hooks/useRestorePreferences";
import { useRef, useState } from "react";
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
  const [view, setView] = useState("Quick");
  const [pasteError, setPasteError] = useState(false);
  const [logoUrl, setLogoUrl] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const {
    previewRef,
    isReady,
    status,
    logoSource,
    downloadQrCode,
    clearStatus,
  } = useQrPreview(data, preferences, logoFile);
  const ready = useSavedPreferences(
    loadQrCodeGeneratorPreferences,
    (value) => {
      setPreferences(value);
      setLogoUrl(value.imageUrl);
    },
    preferences,
    saveQrCodeGeneratorPreferences,
  );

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
    clearStatus();
  }

  return (
    <div className={styles.workspace}>
      <div className={shared.toolbar}>
        <SegmentedControl
          variant="custom"
          optionClassName={styles.choice}
          label="QR settings"
          options={["Quick", "Customize"]}
          value={view}
          onChange={setView}
        />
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
              readOnly={!ready}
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
                  <RangeField
                    className={styles.field}
                    valueClassName={styles.value}
                    label="Size"
                    min={160}
                    max={720}
                    unit="px"
                    value={preferences.size}
                    onChange={(v) => updatePreference("size", v)}
                  />
                  <RangeField
                    className={styles.field}
                    valueClassName={styles.value}
                    label="Margin"
                    min={0}
                    max={80}
                    unit="px"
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
                      <RangeField
                        className={styles.field}
                        valueClassName={styles.value}
                        label="Logo size"
                        min={10}
                        max={50}
                        unit="%"
                        value={Math.round(preferences.imageSize * 100)}
                        onChange={(v) => updatePreference("imageSize", v / 100)}
                      />
                      <RangeField
                        className={styles.field}
                        valueClassName={styles.value}
                        label="Logo margin"
                        min={0}
                        max={40}
                        unit="px"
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
