import { useMemo, useRef, useState } from "react";
import { TableIcon } from "@phosphor-icons/react/dist/ssr/Table";
import type { WorkBook } from "@e965/xlsx";
import ImageDropZone from "../ui/ImageDropZone";
import SegmentedControl from "../ui/SegmentedControl";
import { csvBlob, safeName } from "../../lib/csv-batch";
import { sample } from "./Import";
import { Delimiter, Check, attempt } from "./Workspace";
import BatchPreview from "./BatchPreview";
import ui from "../ui/Shared.module.css";
import s from "./CsvApp.module.css";

type Workbook = {
  book: WorkBook;
  name: string;
  extract: typeof import("../../lib/excel").worksheet;
};
export default function Excel() {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [loading, setLoading] = useState(false);
  const [workbook, setWorkbook] = useState<Workbook>();
  const [error, report] = useState("");
  const [format, setFormat] = useState("As displayed");
  const [delimiter, setDelimiter] = useState(",");
  const [hidden, includeHidden] = useState(false);
  async function open(file?: File) {
    if (loading) return;
    setLoading(true);
    report("");
    try {
      const { readWorkbook, worksheet } = await import("../../lib/excel");
      let book: WorkBook;
      if (file) book = readWorkbook(await file.arrayBuffer());
      else {
        const { utils } = await import("@e965/xlsx");
        book = utils.book_new();
        const rows = sample.split("\n").map((line) => line.split(","));
        utils.book_append_sheet(book, utils.aoa_to_sheet(rows), "Teams");
        utils.book_append_sheet(
          book,
          utils.aoa_to_sheet([
            ["Plan", "Monthly fee"],
            ["Free", 0],
            ["Pro", 12],
            ["Team", 29],
          ]),
          "Pricing",
        );
        utils.book_append_sheet(
          book,
          utils.aoa_to_sheet([
            ["City", "Region"],
            ["Toronto", "North America"],
            ["Seoul", "Asia"],
            ["London", "Europe"],
          ]),
          "Regions",
        );
      }
      if (!book.SheetNames.length) throw Error("No worksheets found.");
      includeHidden(false);
      setWorkbook({
        book,
        extract: worksheet,
        name: file?.name || "workspace.xlsx",
      });
    } catch (e) {
      report(e instanceof Error ? e.message : "Unable to open this workbook.");
    } finally {
      setLoading(false);
    }
  }
  const sheets = useMemo(
    () =>
      attempt(() => {
        if (!workbook) return [];
        const { book, extract } = workbook;
        return book.SheetNames.flatMap((name, i) => {
          if (!hidden && book.Workbook?.Sheets?.[i]?.Hidden) return [];
          const result = extract(book, name, format === "As displayed");
          return [
            {
              ...result,
              label: name,
              name:
                String(i + 1).padStart(2, "0") +
                "-" +
                safeName(name) +
                (delimiter === "\t" ? ".tsv" : ".csv"),
              blob: csvBlob(result, delimiter),
            },
          ];
        });
      }),
    [workbook, hidden, format, delimiter],
  );
  if (!workbook)
    return (
      <section
        className={ui.panel}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          if (e.dataTransfer.files[0]) open(e.dataTransfer.files[0]);
        }}
      >
        <div className={s.stack}>
          <h2 className={ui.heading}>Excel workbook</h2>
          <input
            type="file"
            hidden
            ref={input}
            aria-label="Workbook file"
            accept=".xlsx,.xls,.xlsm"
            onChange={(e) => {
              if (e.target.files?.[0]) open(e.target.files[0]);
              e.target.value = "";
            }}
          />
          <ImageDropZone
            dragging={drag}
            disabled={loading}
            subject="an Excel workbook"
            formats="XLSX, XLS or XLSM"
            onBrowse={() => input.current?.click()}
          />
          {error && <p role="alert">{error}</p>}
          <div className={s.bar}>
            <button
              className={ui.secondaryButton}
              disabled={loading}
              onClick={() => open()}
            >
              <TableIcon />
              Try sample data
            </button>
            <span className={s.note}>
              {loading
                ? "Reading workbook…"
                : "Export one worksheet or download all visible sheets as a ZIP."}
            </span>
          </div>
        </div>
      </section>
    );
  return (
    <>
      <div className={s.bar}>
        <span className={s.file}>
          <TableIcon />
          {workbook.name}
        </span>
        <button className={s.link} onClick={() => setWorkbook(undefined)}>
          Change workbook
        </button>
      </div>
      <div className={ui.panel}>
        <div className={s.stack}>
          <div className={s.bar}>
            <SegmentedControl
              label="Cell values"
              options={["As displayed", "Raw values"]}
              value={format}
              onChange={setFormat}
            />
            <Delimiter value={delimiter} set={setDelimiter} />
            {workbook.book.Workbook?.Sheets?.some((sheet) => sheet.Hidden) && (
              <Check
                label="Include hidden sheets"
                value={hidden}
                set={includeHidden}
              />
            )}
          </div>
          <p className={s.note}>
            The first row is shown as headings and included in each file.
            Formulas use saved results. Uncalculated cells may be blank.
          </p>
        </div>
      </div>
      {sheets.error && <p role="alert">{sheets.error}</p>}
      {sheets.data && (
        <BatchPreview
          title="Worksheets"
          files={sheets.data}
          archive="worksheets.zip"
          key={String(hidden)}
        />
      )}
    </>
  );
}
