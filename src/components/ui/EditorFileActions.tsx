import { FolderOpenIcon } from "@phosphor-icons/react/dist/ssr/FolderOpen";
import { CopyIcon } from "@phosphor-icons/react/dist/ssr/Copy";
import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import { useRef, type ChangeEventHandler } from "react";
import { downloadBlob } from "../../lib/files";
type Props = {
  label: string;
  source: string;
  accept?: string;
  filename: string;
  mime: string;
  onFile: ChangeEventHandler<HTMLInputElement>;
  copy: (text: string) => void;
};
export default function EditorFileActions({
  label,
  source,
  accept,
  filename,
  mime,
  onFile,
  copy,
}: Props) {
  const file = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        hidden
        type="file"
        ref={file}
        accept={accept}
        aria-label={"Load " + label}
        onChange={onFile}
      />
      <button type="button" onClick={() => file.current?.click()}>
        <FolderOpenIcon />
        Open file
      </button>
      <button
        title={"Copy " + label}
        aria-label={"Copy " + label}
        disabled={!source}
        onClick={() => copy(source)}
      >
        <CopyIcon />
      </button>
      <button
        title={"Download " + label}
        aria-label={"Download " + label}
        disabled={!source}
        onClick={() =>
          downloadBlob(new Blob([source], { type: mime }), filename)
        }
      >
        <DownloadSimpleIcon />
      </button>
    </>
  );
}
