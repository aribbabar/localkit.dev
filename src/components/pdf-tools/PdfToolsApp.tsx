import { ExportIcon } from "@phosphor-icons/react/dist/ssr/Export";
import { FileDocIcon } from "@phosphor-icons/react/dist/ssr/FileDoc";
import { FileTextIcon } from "@phosphor-icons/react/dist/ssr/FileText";
import { FileZipIcon } from "@phosphor-icons/react/dist/ssr/FileZip";
import { ImageIcon } from "@phosphor-icons/react/dist/ssr/Image";
import { ScissorsIcon } from "@phosphor-icons/react/dist/ssr/Scissors";
import { UniteIcon } from "@phosphor-icons/react/dist/ssr/Unite";
import shared from "../ui/Shared.module.css";
import styles from "./PdfToolsApp.module.css";
import { cancel } from "../../workers/pdf";
import { useState } from "react";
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

const TOOL_COMPONENTS: Record<ToolId, () => React.JSX.Element> = {
  merge: () => <MergePdf />,
  split: () => <SplitPdf />,
  extract: () => <ExtractPages />,
  "to-images": () => <PdfToImages />,
  "to-text": () => <PdfToText />,
  "to-word": () => <PdfToWord />,
  compress: () => <CompressPdf />,
};

export default function PdfToolsApp() {
  const [activeTool, setActiveTool] = useState<ToolId>("merge");

  const ActiveComponent = TOOL_COMPONENTS[activeTool];

  return (
    <div className={styles.layout}>
      {/* Sidebar navigation */}
      <nav className={styles.navigation}>
        {TOOLS.map((tool) => (
          <button
            key={tool.id}
            type="button"
            onClick={() => {
              if (tool.id !== activeTool) {
                cancel();
                setActiveTool(tool.id);
              }
            }}
            className={`${styles.tab} ${
              activeTool === tool.id ? styles.active : styles.idle
            }`}
          >
            <div
              className={`${styles.badge} ${
                activeTool === tool.id ? styles.selectedBadge : styles.idleBadge
              }`}
            >
              {tool.icon}
            </div>
            <div className={styles.details}>
              <p className={styles.title}>{tool.label}</p>
              <p className={styles.description}>{tool.description}</p>
            </div>
          </button>
        ))}
      </nav>

      {/* Active tool content */}
      <div className={styles.details}>
        <ActiveComponent />
      </div>
    </div>
  );
}
