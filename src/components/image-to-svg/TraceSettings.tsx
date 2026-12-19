import shared from "../ui/Shared.module.css";
import localStyles from "./TraceSettings.module.css";
import type { ChangeEvent } from "react";
import styles from "./ImageToSvgTool.module.css";
import {
  POTRACE_PRESETS,
  POTRACE_PREVIEW_MAX_DIM,
  type PotraceOptions,
  type PotracePresetId,
} from "../../lib/image-to-svg";
import { DEFAULT_IMAGE_TO_SVG_PREFERENCES } from "./preferences";
const TURN_POLICY_LABELS = [
  "Black",
  "White",
  "Left",
  "Right",
  "Minority",
  "Majority",
  "Random",
];

const POTRACE_PRESET_IDS = Object.keys(POTRACE_PRESETS) as PotracePresetId[];

function matchesPreset<T extends object>(options: T, presetOptions: T) {
  return Object.keys(presetOptions).every(
    (key) => options[key as keyof T] === presetOptions[key as keyof T],
  );
}

export default function TraceSettings({
  potraceOpts,
  setPotraceOpts,
}: {
  potraceOpts: PotraceOptions;
  setPotraceOpts: React.Dispatch<React.SetStateAction<PotraceOptions>>;
}) {
  const currentPotracePreset =
    POTRACE_PRESET_IDS.find((presetId) =>
      matchesPreset(potraceOpts, POTRACE_PRESETS[presetId].options),
    ) ?? "custom";

  // ── Helpers for settings ─────────────────────────────────────────────

  function updatePotrace<K extends keyof PotraceOptions>(
    key: K,
    value: PotraceOptions[K],
  ) {
    setPotraceOpts((prev) => ({ ...prev, [key]: value }));
  }

  function applyPotracePreset(presetId: PotracePresetId) {
    setPotraceOpts({ ...POTRACE_PRESETS[presetId].options });
  }

  function resetSettings() {
    setPotraceOpts({ ...DEFAULT_IMAGE_TO_SVG_PREFERENCES.potrace });
  }

  return (
    <>
      {" "}
      <div className={shared.sectionHeader}>
        <h3 className={shared.heading}>Vectorization Settings</h3>
        <button
          type="button"
          onClick={resetSettings}
          className={localStyles.reset}
          title="Reset to default values"
        >
          Reset
        </button>
      </div>
      <div className={shared.fieldGroup}>
        <SelectField
          label="Preset"
          value={currentPotracePreset}
          onChange={(e) => {
            if (e.target.value === "custom") return;
            applyPotracePreset(e.target.value as PotracePresetId);
          }}
          tooltip="Apply a tuned starting point for common image types. Once you adjust individual controls, the preset switches to Custom."
        >
          {POTRACE_PRESET_IDS.map((presetId) => ({
            value: presetId,
            label: POTRACE_PRESETS[presetId].label,
          })).map((preset) => (
            <option key={preset.value} value={preset.value}>
              {preset.label}
            </option>
          ))}
          <option value="custom">Custom</option>
        </SelectField>

        <p className={localStyles.description}>
          {currentPotracePreset === "custom"
            ? "Custom Potrace tuning. Choose a preset to quickly reapply a starting profile."
            : POTRACE_PRESETS[currentPotracePreset].description}
        </p>

        <p className={localStyles.warning}>
          <svg
            className={localStyles.warningIcon}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          Potrace is GPL-v2.0 and works best when you want tighter, simpler SVG
          output.
        </p>
      </div>
      <div className={localStyles.settings}>
        <>
          <SliderField
            label="Noise Filter"
            value={potraceOpts.turdsize}
            min={0}
            max={100}
            step={1}
            onChange={(v) => updatePotrace("turdsize", v)}
            tooltip="Removes small speckles and noise smaller than this area (in pixels). Higher values give a cleaner result but may remove small details."
          />

          <SelectField
            label="Turn Policy"
            value={potraceOpts.turnpolicy}
            onChange={(e) =>
              updatePotrace("turnpolicy", Number(e.target.value))
            }
            tooltip="How to resolve ambiguities when tracing edges. Minority and Majority usually give the best results for most images."
          >
            {TURN_POLICY_LABELS.map((label, i) => (
              <option key={i} value={i}>
                {label}
              </option>
            ))}
          </SelectField>

          <SliderField
            label="Corner Smoothness"
            value={potraceOpts.alphamax}
            min={0}
            max={1.34}
            step={0.01}
            onChange={(v) => updatePotrace("alphamax", v)}
            tooltip="Controls how smooth corners are. 0 produces only sharp corners, 1.34 creates the smoothest possible curves."
          />

          <CheckboxField
            label="Optimize curves"
            checked={potraceOpts.opticurve === 1}
            onChange={(v) => updatePotrace("opticurve", v ? 1 : 0)}
            tooltip="Joins adjacent curves to create a simpler, smaller SVG file. Usually produces better results when enabled."
          />

          <SliderField
            label="Optimization Tolerance"
            value={potraceOpts.opttolerance}
            min={0}
            max={1}
            step={0.01}
            onChange={(v) => updatePotrace("opttolerance", v)}
            tooltip="How much curves can deviate when being optimized. Higher values produce simpler output but less accurately match the original."
          />

          <CheckboxField
            label="Extract colors"
            checked={potraceOpts.extractcolors}
            onChange={(v) => updatePotrace("extractcolors", v)}
            tooltip="Detects and preserves colors from the original image. When off, output is black and white only."
          />

          <SliderField
            label="Color Levels"
            value={potraceOpts.posterizelevel}
            min={1}
            max={255}
            step={1}
            onChange={(v) => updatePotrace("posterizelevel", v)}
            tooltip="Number of color levels to use. Higher values capture more color detail but create a more complex (larger) SVG."
          />

          <SelectField
            label="Color Algorithm"
            value={potraceOpts.posterizationalgorithm}
            onChange={(e) =>
              updatePotrace("posterizationalgorithm", Number(e.target.value))
            }
            tooltip="How colors are reduced. Simple divides colors evenly, Interpolation blends between levels for smoother gradients."
          >
            <option value={0}>Simple</option>
            <option value={1}>Interpolation</option>
          </SelectField>
        </>
      </div>
      <p className={localStyles.footnote}>
        Live preview updates the selected file after a short pause and uses a
        reduced {POTRACE_PREVIEW_MAX_DIM}px source for speed. Use the full
        convert action to refresh downloadable SVGs for every file.
      </p>
    </>
  );
}
function InfoTooltip({ text }: { text: string }) {
  return (
    <span className={localStyles.tooltip}>
      <svg
        className={localStyles.help}
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9 5.25h.008v.008H12v-.008z"
        />
      </svg>
      <span className={localStyles.tooltipText}>{text}</span>
    </span>
  );
}

function SliderField({
  label,
  value,
  min,
  max,
  step,
  onChange,
  unit = "",
  tooltip,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  unit?: string;
  tooltip?: string;
}) {
  return (
    <div>
      <label className={shared.labelRow}>
        <span className={localStyles.label}>
          {label}
          {tooltip && <InfoTooltip text={tooltip} />}
        </span>
        <span className={shared.value}>
          {step < 1 ? value.toFixed(step < 0.1 ? 2 : 1) : value}
          {unit}
        </span>
      </label>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`${styles.sliderRange} ${shared.control}`}
      />
    </div>
  );
}

function CheckboxField({
  label,
  checked,
  onChange,
  tooltip,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  tooltip?: string;
}) {
  return (
    <label className={shared.checkboxLabel}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className={shared.visuallyHidden}
      />
      <div
        className={`${shared.checkbox} ${
          checked ? localStyles.checked : shared.inactive
        }`}
      >
        <svg
          className={`${shared.checkIcon} ${checked ? shared.block : shared.hidden}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="3"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M4.5 12.75l6 6 9-13.5"
          />
        </svg>
      </div>
      <span className={localStyles.check}>
        {label}
        {tooltip && <InfoTooltip text={tooltip} />}
      </span>
    </label>
  );
}

function SelectField({
  label,
  value,
  onChange,
  children,
  tooltip,
}: {
  label: string;
  value: string | number;
  onChange: (e: ChangeEvent<HTMLSelectElement>) => void;
  children: React.ReactNode;
  tooltip?: string;
}) {
  return (
    <div>
      <label className={localStyles.fieldLabel}>
        {label}
        {tooltip && <InfoTooltip text={tooltip} />}
      </label>
      <select value={value} onChange={onChange} className={shared.select}>
        {children}
      </select>
    </div>
  );
}
