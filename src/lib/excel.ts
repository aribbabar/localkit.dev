import { read, utils, type WorkBook } from "@e965/xlsx";
import type { NamedSheet } from "./csv-batch";

export function readWorkbook(bytes: ArrayBuffer) {
  const signature = new Uint8Array(bytes, 0, Math.min(8, bytes.byteLength));
  if (!(
    (signature[0] === 0x50 && signature[1] === 0x4b) ||
    (signature[0] === 0xd0 && signature[1] === 0xcf)
  ))
    throw Error("Choose an Excel workbook (.xlsx, .xlsm or .xls).");
  return read(bytes, { type: "array", cellFormula: true, cellText: true });
}
export function worksheet(
  book: WorkBook,
  name: string,
  formatted: boolean,
): NamedSheet {
  const sheet = book.Sheets[name];
  if (!sheet?.["!ref"]) return { name, headers: [], rows: [] };
  const { s, e } = utils.decode_range(sheet["!ref"]);
  if ((e.r - s.r + 1) * (e.c - s.c + 1) > 5000000)
    throw Error(
      "This worksheet spans more than 5 million cells. Trim unused rows and columns before converting.",
    );
  const matrix = utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: !formatted,
    defval: "",
    blankrows: true,
  });
  const rows = matrix.map((row) => row.map((cell) => String(cell ?? "")));
  return { name, headers: rows.shift() ?? [], rows };
}
