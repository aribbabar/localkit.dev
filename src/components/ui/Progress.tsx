import styles from "./Progress.module.css";
export function Progress({
  label,
  value,
  fillClassName = styles.progressFill,
}: {
  label: string;
  value: number;
  fillClassName?: string;
}) {
  const percent = Math.min(100, Math.max(0, Math.round(value)));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={percent}
      className={styles.progressTrack}
    >
      <div className={fillClassName} style={{ width: percent + "%" }} />
    </div>
  );
}
