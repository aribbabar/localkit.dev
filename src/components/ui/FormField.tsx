import type { ReactNode } from "react";
import shared from "./Shared.module.css";
export function FormField({
  id,
  label,
  children,
  hint,
  error,
}: {
  id: string;
  label: ReactNode;
  children: ReactNode;
  hint?: string;
  error?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className={shared.fieldLabel}>
        {label}
      </label>
      {children}
      {hint && <p className={shared.hint}>{hint}</p>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
