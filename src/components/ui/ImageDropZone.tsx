import { EmptyState } from "./EmptyState";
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
      <EmptyState hint={formats}>
        Drop {subject} here or <span className={shared.highlight}>browse</span>
      </EmptyState>
    </button>
  );
}
