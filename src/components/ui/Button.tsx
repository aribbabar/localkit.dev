import type { ComponentProps } from "react";
import styles from "./Button.module.css";
const variants = {
  primary: styles.primary,
  secondary: styles.secondaryButton,
  download: styles.downloadButton,
  clear: styles.clearButton,
  plain: undefined,
};
export function Button({
  variant = "secondary",
  busy = false,
  accent,
  disabled,
  className,
  ...props
}: ComponentProps<"button"> & {
  variant?: keyof typeof variants;
  accent?: "blue" | "purple";
  busy?: boolean;
}) {
  const base = variants[variant];
  return (
    <button
      type="button"
      data-accent={accent}
      className={[base, className].filter(Boolean).join(" ")}
      aria-busy={busy || undefined}
      disabled={busy || disabled}
      {...props}
    />
  );
}
