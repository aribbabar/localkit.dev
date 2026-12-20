import { UploadSimpleIcon } from "@phosphor-icons/react/dist/ssr/UploadSimple";
import shared from "./Shared.module.css";

interface Props {
  dragging: boolean;
  disabled?: boolean;
  onBrowse: () => void;
  formats: string;
  subject?: string;
}
export default function ImageDropZone({
  dragging,
  disabled,
  onBrowse,
  formats,
  subject = "images",
}: Props) {
  return (
    <button
      type="button"
      disabled={disabled}
      className={
        shared.dropZone + " " + (dragging ? shared.dragActive : shared.dragIdle)
      }
      onClick={onBrowse}
    >
      <span className={shared.uploadBadge}>
        <UploadSimpleIcon aria-hidden="true" className={shared.uploadIcon} />
      </span>
      <span className={shared.heading}>
        Drop {subject} here or <span className={shared.highlight}>browse</span>
      </span>
      <span className={shared.fileHint}>{formats}</span>
    </button>
  );
}
