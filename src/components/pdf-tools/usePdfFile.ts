import { useState, useRef, useEffect } from "react";
import { getPageCount } from "../../workers/pdf";

export function usePdfFile(reportError: (message: string) => void) {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const version = useRef(0);
  useEffect(
    () => () => {
      version.current++;
    },
    [],
  );
  function clearFile() {
    version.current++;
    setFile(null);
    setPageCount(0);
  }
  async function loadFile(next: File) {
    const request = ++version.current;
    setFile(next);
    setPageCount(0);
    reportError("");
    try {
      const count = await getPageCount(next);
      if (request !== version.current) return;
      if (!count) throw new Error("The document has no pages.");
      setPageCount(count);
    } catch (error) {
      if (request !== version.current) return;
      clearFile();
      reportError(
        "Error reading PDF: " +
          (error instanceof Error ? error.message : String(error)),
      );
    }
  }
  return { file, pageCount, loadFile, clearFile };
}
