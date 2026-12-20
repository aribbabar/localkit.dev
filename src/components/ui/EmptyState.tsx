import type { ReactNode } from "react";
import { UploadSimpleIcon } from "@phosphor-icons/react/dist/ssr/UploadSimple";
import shared from "./Shared.module.css";

export function EmptyState({
  children,
  hint,
  badgeClassName,
  icon,
}: {
  children: ReactNode;
  hint?: ReactNode;
  badgeClassName?: string;
  icon?: ReactNode;
}) {
  return (
    <>
      <span
        className={[shared.uploadBadge, badgeClassName]
          .filter(Boolean)
          .join(" ")}
      >
        {icon ?? (
          <UploadSimpleIcon aria-hidden="true" className={shared.uploadIcon} />
        )}
      </span>
      <span className={shared.heading}>{children}</span>
      {hint && <span className={shared.fileHint}>{hint}</span>}
    </>
  );
}
