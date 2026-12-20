import { ExportIcon } from "@phosphor-icons/react/dist/ssr/Export";
import { FileDocIcon } from "@phosphor-icons/react/dist/ssr/FileDoc";
import { FileTextIcon } from "@phosphor-icons/react/dist/ssr/FileText";
import { FileZipIcon } from "@phosphor-icons/react/dist/ssr/FileZip";
import { ImageIcon } from "@phosphor-icons/react/dist/ssr/Image";
import { ScissorsIcon } from "@phosphor-icons/react/dist/ssr/Scissors";
import { UniteIcon } from "@phosphor-icons/react/dist/ssr/Unite";
import shared from "../ui/Shared.module.css";
import styles from "./PdfToolsApp.module.css";
import { cancel, getPageCount } from "../../workers/pdf";
import { useEffect, useState } from "react";
import { PdfDropZone, formatSize } from "./shared";
import { FilePdfIcon } from "@phosphor-icons/react/dist/ssr/FilePdf";
import ImagesToPdf from "./tools/ImagesToPdf";
import MergePdf from "./tools/MergePdf";
import SplitPdf from "./tools/SplitPdf";
import PdfToImages from "./tools/PdfToImages";
import PdfToText from "./tools/PdfToText";
import ExtractPages from "./tools/ExtractPages";
import CompressPdf from "./tools/CompressPdf";
import PdfToWord from "./tools/PdfToWord";

const TOOLS = [
  {
    id: "merge",
    label: "Merge",
    description: "Combine multiple PDFs into one",
    icon: <UniteIcon aria-hidden="true" className={shared.icon} />,
  },
  {
    id: "split",
    label: "Split",
    description: "Split a PDF into multiple files",
    icon: <ScissorsIcon aria-hidden="true" className={shared.icon} />,
  },
  {
    id: "extract",
    label: "Extract",
    description: "Extract specific pages",
    icon: <ExportIcon aria-hidden="true" className={shared.icon} />,
  },
  {
    id: "to-images",
    label: "To Images",
    description: "Convert pages to PNG or JPEG",
    icon: <ImageIcon aria-hidden="true" className={shared.icon} />,
  },
  {
    id: "from-images",
    label: "Images to PDF",
    description: "Create a PDF from images",
    icon: <FilePdfIcon aria-hidden="true" className={shared.icon} />,
  },
  {
    id: "to-text",
    label: "To Text",
    description: "Extract text or HTML content",
    icon: <FileTextIcon aria-hidden="true" className={shared.icon} />,
  },
  {
    id: "to-word",
    label: "To Word",
    description: "Convert PDF to Word (.docx)",
    icon: <FileDocIcon aria-hidden="true" className={shared.icon} />,
  },
  {
    id: "compress",
    label: "Compress",
    description: "Reduce PDF file size",
    icon: <FileZipIcon aria-hidden="true" className={shared.icon} />,
  },
] as const;

type ToolId = (typeof TOOLS)[number]["id"];

const SINGLE_TOOLS = {
  split: SplitPdf,
  extract: ExtractPages,
  "to-images": PdfToImages,
  "to-text": PdfToText,
  "to-word": PdfToWord,
  compress: CompressPdf,
};
type SingleTool = keyof typeof SINGLE_TOOLS;

export default function PdfToolsApp({ operation }: { operation?: SingleTool }) {
  const [activeTool, setActiveTool] = useState<ToolId>(operation ?? "merge");
  const [files, setFiles] = useState<File[]>([]);
  const [selected, setSelected] = useState(0);

  function updateFiles(next: File[]) {
    setSelected(Math.max(0, next.indexOf(files[selected])));
    setFiles(next);
  }
  return (
    <div className={styles.layout}>
      {!operation && (
        <nav className={styles.navigation} aria-label="PDF tools">
          {TOOLS.map((tool) => (
            <button
              key={tool.id}
              type="button"
              className={styles.tab}
              aria-pressed={activeTool === tool.id}
              title={tool.description}
              onClick={() => {
                if (activeTool === tool.id) return;
                cancel();
                setActiveTool(tool.id);
              }}
            >
              {tool.icon}
              {tool.label}
            </button>
          ))}
        </nav>
      )}
      {activeTool === "from-images" ? (
        <ImagesToPdf />
      ) : activeTool === "merge" ? (
        <MergePdf files={files} onChange={updateFiles} />
      ) : !files.length ? (
        <PdfDropZone multiple={false} onFiles={updateFiles} />
      ) : (
        <SingleDocument
          key={activeTool + "-" + selected}
          tool={activeTool}
          files={files}
          selected={selected}
          onSelect={(index) => {
            cancel();
            setSelected(index);
          }}
          onClear={() => {
            cancel();
            updateFiles([]);
          }}
        />
      )}
    </div>
  );
}

function SingleDocument({
  tool,
  files,
  selected,
  onSelect,
  onClear,
}: {
  tool: SingleTool;
  files: File[];
  selected: number;
  onSelect: (index: number) => void;
  onClear: () => void;
}) {
  const file = files[selected];
  const [pageCount, setPageCount] = useState(0);
  const [error, setError] = useState("");
  const Tool = SINGLE_TOOLS[tool];
  useEffect(() => {
    let active = true;
    getPageCount(file)
      .then((count) => {
        if (!active) return;
        if (count) setPageCount(count);
        else setError("This PDF has no pages.");
      })
      .catch((reason) => {
        if (active)
          setError(
            "Could not read this PDF. " + String(reason.message ?? reason),
          );
      });
    return () => {
      active = false;
    };
  }, [file]);
  return (
    <div className={shared.sections}>
      <div className={styles.document}>
        <FilePdfIcon aria-hidden="true" size={24} className={styles.pdfIcon} />
        <div className={shared.fileDetails}>
          {files.length > 1 ? (
            <select
              aria-label="Active PDF"
              className={styles.select}
              value={selected}
              onChange={(e) => onSelect(Number(e.target.value))}
            >
              {files.map((item, i) => (
                <option key={i} value={i}>
                  {item.name}
                </option>
              ))}
            </select>
          ) : (
            <p className={shared.fileName} title={file.name}>
              {file.name}
            </p>
          )}
          <p className={shared.microcopy}>
            {formatSize(file.size)}
            {pageCount > 0 &&
              ` · ${pageCount} ${pageCount === 1 ? "page" : "pages"}`}
          </p>
        </div>
        {files.length === 1 && (
          <button
            type="button"
            className={shared.clearButton}
            onClick={onClear}
          >
            Change file
          </button>
        )}
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : pageCount ? (
        <Tool file={file} pageCount={pageCount} />
      ) : (
        <p role="status">Reading PDF…</p>
      )}
    </div>
  );
}
