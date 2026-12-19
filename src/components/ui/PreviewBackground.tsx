import shared from "./Shared.module.css";
import styles from "./PreviewBackground.module.css";
export type BgMode = "dark" | "light" | "checker";
export function PreviewBackground({
  value,
  onChange,
}: {
  value: BgMode;
  onChange: (mode: BgMode) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Preview background"
      className={shared.segments}
    >
      {(["light", "dark", "checker"] as const).map((mode) => (
        <button
          key={mode}
          type="button"
          className={styles.swatch}
          aria-pressed={value === mode}
          title={
            { light: "Light", dark: "Dark", checker: "Checkerboard" }[mode]
          }
          onClick={() => onChange(mode)}
        >
          <span className={styles.surface} data-bg={mode} />
        </button>
      ))}
    </div>
  );
}
