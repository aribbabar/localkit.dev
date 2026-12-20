import { useRef } from "react";
import { useFileDrop } from "../../hooks/useFileDrop";
import EditorFileActions from "../ui/EditorFileActions";
import { maxBytes, readText } from "../../lib/text-diff";
import s from "./TextDiff.module.css";

export default function DiffEditor({
  label,
  source,
  change,
  notify,
}: {
  label: string;
  source: string;
  change: (text: string) => void;
  notify: (message: string) => void;
}) {
  const revision = useRef(0);
  const drop = useFileDrop(async ([file]) => {
    if (!file) return;
    const current = ++revision.current;
    if (file.size > maxBytes) return notify("Choose a file up to 2 MB.");
    try {
      const text = readText(await file.arrayBuffer());
      if (current === revision.current) change(text);
    } catch {
      notify("Choose a UTF-8 text file. Binary files are unsupported.");
    }
  });
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      notify(label + " copied.");
    } catch {
      notify("Allow clipboard access to copy.");
    }
  }
  return (
    <div
      className={s.panel}
      data-dragging={drop.isDragging}
      onDrop={drop.handleDrop}
      onDragOver={drop.handleDragOver}
      onDragLeave={drop.handleDragLeave}
    >
      <div className={s.head}>
        <strong>{label}</strong>
        <EditorFileActions
          label={label}
          source={source}
          filename={label.toLowerCase() + ".txt"}
          mime="text/plain"
          copy={copy}
          onFile={drop.handleFileInputChange}
        />
      </div>
      <textarea
        aria-label={label}
        value={source}
        onChange={(e) => {
          revision.current++;
          change(e.target.value);
        }}
        placeholder={
          "Paste " + label.toLowerCase() + " text or drop a file here"
        }
        spellCheck={false}
      />
    </div>
  );
}
