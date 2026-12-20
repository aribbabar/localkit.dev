import type { ComponentProps } from "react";
import styles from "./IconButton.module.css";
export function IconButton({
  label,
  variant = "boxed",
  className,
  ...props
}: ComponentProps<"button"> & { label: string; variant?: "boxed" | "plain" }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={
        [variant === "boxed" && styles.button, className]
          .filter(Boolean)
          .join(" ") || undefined
      }
      {...props}
    />
  );
}
