import { CheckIcon } from "@phosphor-icons/react/dist/ssr/Check";
import { CopyIcon } from "@phosphor-icons/react/dist/ssr/Copy";
import type { ComponentProps } from "react";
import { IconButton } from "./IconButton";
export function CopyButton({
  label,
  copied = false,
  ...props
}: ComponentProps<"button"> & { label: string; copied?: boolean }) {
  return (
    <IconButton variant="plain" label={copied ? "Copied" : label} {...props}>
      {copied ? <CheckIcon /> : <CopyIcon />}
    </IconButton>
  );
}
