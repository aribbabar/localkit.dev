import { csv, validate, type Sheet } from "./csv";

export type NamedSheet = Sheet & { name: string };
export type JoinMode = "All keys" | "First file" | "Matches only";

export function merge(
  sheets: NamedSheet[],
  key: string,
  mode: JoinMode,
  source: boolean,
): Sheet {
  if (sheets.length < 2) throw Error("Choose at least two files.");
  sheets.forEach((s) => validate(s.headers));
  if (!key) {
    const headers = [...new Set(sheets.flatMap((s) => s.headers))];
    const rows = sheets.flatMap((sheet) => {
      const positions = headers.map((h) => sheet.headers.indexOf(h));
      return sheet.rows.map((row) => {
        const cells = positions.map((p) => row[p] ?? "");
        if (source) cells.push(sheet.name);
        return cells;
      });
    });
    if (source) {
      let name = "Source file";
      while (headers.includes(name)) name += "_";
      headers.push(name);
    }
    return { headers, rows };
  }
  const headers = [key];
  const parts = sheets.map((sheet) => {
    const index = sheet.headers.indexOf(key);
    if (index < 0) throw Error("Select a column shared by all files.");
    const records = new Map<string, string[]>();
    for (const row of sheet.rows) {
      const id = row[index];
      if (!id.trim() || records.has(id))
        throw Error(
          sheet.name + " needs unique, nonempty values in " + key + ".",
        );
      records.set(id, row);
    }
    const positions = sheet.headers.flatMap((name, i) => {
      if (i === index) return [];
      let label = name;
      for (let n = 2; headers.includes(label); n++)
        label = name + " (" + n + ")";
      headers.push(label);
      return [i];
    });
    return { records, positions };
  });
  const keys =
    mode === "All keys"
      ? new Set(parts.flatMap((p) => [...p.records.keys()]))
      : parts[0].records.keys();
  const rows: string[][] = [];
  for (const id of keys) {
    if (mode === "Matches only" && !parts.every((p) => p.records.has(id)))
      continue;
    rows.push([
      id,
      ...parts.flatMap((p) => {
        const row = p.records.get(id);
        return p.positions.map((i) => row?.[i] ?? "");
      }),
    ]);
  }
  return { headers, rows };
}

export function safeName(name: string) {
  return (
    name
      .replace(/[<>:"/\\|?*\p{Cc}]/gu, "_")
      .trim()
      .slice(0, 90)
      .replace(/^[. ]+|[. ]+$/g, "") || "blank"
  );
}
export type SplitMode = "Rows" | "File size" | "Column";
export function split(
  sheet: Sheet,
  mode: SplitMode,
  limit: number,
  column: number,
  header: boolean,
  delimiter: string,
) {
  if (!sheet.rows.length) throw Error("There are no data rows to split.");
  if (mode !== "Column" && (!Number.isSafeInteger(limit) || limit < 1))
    throw Error("Enter a positive whole number.");
  const groups = new Map<string, string[][]>();
  if (mode === "Column") {
    for (const row of sheet.rows) {
      const key = row[column];
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(row);
    }
  } else if (mode === "Rows") {
    for (let i = 0; i < sheet.rows.length; i += limit)
      groups.set(String(i), sheet.rows.slice(i, i + limit));
  } else {
    // Count encoded bytes including quotes, header and CRLF between records.
    const encoder = new TextEncoder();
    const size = (row: string[]) =>
      encoder.encode(csv({ headers: [], rows: [row] }, delimiter, false))
        .length;
    const prefix = header ? size(sheet.headers) + 2 : 0;
    let bytes = prefix,
      part: string[][] = [];
    for (const [i, row] of sheet.rows.entries()) {
      const length = size(row);
      if (prefix + length > limit)
        throw Error(
          "Row " +
            (i + 1) +
            " cannot fit in this size limit. Increase the limit to keep each record intact.",
        );
      if (!part.length || bytes + 2 + length > limit) {
        part = [];
        groups.set(String(i), part);
        bytes = prefix;
      }
      bytes += length + (part.length ? 2 : 0);
      part.push(row);
    }
  }
  return Array.from(groups, ([value, rows], i) => {
    const suffix = mode === "Column" ? "-" + safeName(value) : "";
    const name =
      "part-" +
      String(i + 1).padStart(3, "0") +
      suffix +
      (delimiter === "\t" ? ".tsv" : ".csv");
    const part = { headers: sheet.headers, rows };
    return { ...part, name, blob: csvBlob(part, delimiter, header) };
  });
}
export function csvBlob(sheet: Sheet, delimiter: string, header = true) {
  return new Blob([csv(sheet, delimiter, header)], {
    type: "text/csv;charset=utf-8",
  });
}
