import {
  PRESETS,
  defaults,
  type TraceOptions,
  type Preset,
} from "../../lib/image-to-svg";
import styles from "./TraceSettings.module.css";
import shared from "../ui/Shared.module.css";

export default function TraceSettings({
  settings,
  onChange,
}: {
  settings: TraceOptions;
  onChange: (options: TraceOptions) => void;
}) {
  const update = (patch: Partial<TraceOptions>) =>
    onChange({ ...settings, ...patch });
  return (
    <div className={styles.controls}>
      <div className={shared.segments} role="group" aria-label="Mode">
        {(["color", "mono"] as const).map((mode) => (
          <button
            className={styles.option}
            key={mode}
            aria-pressed={settings.mode === mode}
            onClick={() => {
              if (mode !== settings.mode) update({ mode });
            }}
          >
            {mode === "color" ? "Color" : "Black & white"}
          </button>
        ))}
      </div>
      <label>
        Preset
        <select
          value={settings.preset}
          onChange={(event) => {
            const preset = event.target.value as Preset;
            update({ preset, ...PRESETS[preset], colors: 0 });
          }}
        >
          <option value="logo">Logo</option>
          <option value="illustration">Illustration</option>
          <option value="photo">Photo</option>
        </select>
      </label>
      {(["detail", "smoothness"] as const).map((key) => (
        <label key={key} className={styles.slider}>
          <span>
            {key === "detail" ? "Detail" : "Smoothness"}
            <output>{settings[key]}</output>
          </span>
          <input
            aria-label={key === "detail" ? "Detail" : "Smoothness"}
            type="range"
            min="0"
            max="100"
            step="5"
            value={settings[key]}
            onChange={(e) => update({ [key]: e.target.valueAsNumber })}
          />
        </label>
      ))}
      {settings.mode === "color" && (
        <label>
          Colors
          <select
            value={settings.colors}
            onChange={(e) => update({ colors: Number(e.target.value) })}
          >
            <option value="0">Auto</option>
            {[2, 4, 8, 16, 32, 64].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      )}
      <label
        className={styles.remove}
        title="Remove a solid edge color shared by at least three corners"
      >
        <input
          type="checkbox"
          checked={settings.removeBackground}
          onChange={(e) => update({ removeBackground: e.target.checked })}
        />
        Remove background
      </label>
      <button className={shared.clearButton} onClick={() => onChange(defaults)}>
        Reset
      </button>
    </div>
  );
}
