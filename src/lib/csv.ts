import Papa from "papaparse";

export type Sheet = { headers: string[]; rows: string[][] };
export const delimiters = [",", ";", "\t", "|"];
function detectDelimiter(text: string) {
  const sample = Papa.parse(text, {
    preview: 10,
    skipEmptyLines: true,
    delimitersToGuess: delimiters,
  });
  // An uneven file may fail the multi-record heuristic. Check the header alone.
  if (sample.errors.some((e) => e.type === "Delimiter")) {
    const first = text.split(/\r?\n|\r/, 1)[0];
    return Papa.parse(first, { delimitersToGuess: delimiters }).meta.delimiter;
  }
  return sample.meta.delimiter;
}
export function parseRecords(text: string, delimiter = "") {
  if (!text.trim()) throw Error("Enter some data first.");
  // Exclude blank records only while detecting the separator.
  const separator = delimiter || detectDelimiter(text);
  const parsed = Papa.parse<string[]>(text, { delimiter: separator });

  const rows = parsed.data;
  if (
    /[\r\n]$/.test(text) &&
    rows.at(-1)?.length === 1 &&
    rows.at(-1)?.[0] === ""
  )
    rows.pop();
  return {
    rows,
    errors: parsed.errors.filter((e) => e.type !== "Delimiter"),
    separator,
  };
}
export function parseSheet(text: string, delimiter = "", header = true): Sheet {
  const { rows, errors } = parseRecords(text, delimiter);
  if (errors.length) throw Error(errors[0].message);
  const width = rows.reduce((n, row) => Math.max(n, row.length), 0);
  const names = header ? rows.shift() : undefined;
  return {
    headers: Array.from(
      { length: width },
      (_, i) => names?.[i] ?? "Column " + (i + 1),
    ),
    rows: rows.map((row) => row.concat(Array(width - row.length).fill(""))),
  };
}

export function csv(sheet: Sheet, delimiter = ",", header = true) {
  return Papa.unparse(header ? [sheet.headers, ...sheet.rows] : sheet.rows, {
    delimiter,
  });
}
export function validate(headers: string[]) {
  if (
    headers.some((h) => !h.trim()) ||
    new Set(headers).size !== headers.length
  )
    throw Error(
      "Use unique, nonempty column names or turn off the header option.",
    );
}
export function toJson(
  sheet: Sheet,
  compact = false,
  arrays = false,
  indent = 2,
  omitEmpty = false,
) {
  if (!arrays) validate(sheet.headers);
  return JSON.stringify(
    arrays
      ? sheet.rows
      : sheet.rows.map((row) =>
          Object.fromEntries(
            sheet.headers.flatMap((h, i) =>
              omitEmpty && row[i] === "" ? [] : [[h, row[i]]],
            ),
          ),
        ),
    null,
    compact ? 0 : indent,
  );
}
export function fromJson(text: string): Sheet {
  const records = JSON.parse(text);
  if (
    Array.isArray(records) &&
    records.length &&
    records.every(Array.isArray)
  ) {
    const width = records.reduce((n, row) => Math.max(n, row.length), 0);
    if (!width) throw Error("No fields found.");
    const headers = Array.from(
      { length: width },
      (_, i) => "Column " + (i + 1),
    );
    return {
      headers,
      rows: records.map((row) =>
        headers.map((_, i) =>
          row[i] == null
            ? ""
            : typeof row[i] === "object"
              ? JSON.stringify(row[i])
              : String(row[i]),
        ),
      ),
    };
  }
  if (
    !Array.isArray(records) ||
    !records.length ||
    records.some((r) => !r || typeof r !== "object" || Array.isArray(r))
  )
    throw Error("Provide a JSON array of objects.");
  const headers = [...new Set(records.flatMap((r) => Object.keys(r)))];
  if (!headers.length) throw Error("No fields found.");
  return {
    headers,
    rows: records.map((r) =>
      headers.map((h) => {
        const value = Object.hasOwn(r, h) ? r[h] : null;
        return value == null
          ? ""
          : typeof value === "object"
            ? JSON.stringify(value)
            : String(value);
      }),
    ),
  };
}

export const defaults = {
  trim: true,
  spaces: false,
  invisible: false,
  empty: true,
  columns: false,
  duplicates: true,
  normalize: false,
  key: -1,
  fill: "",
  find: "",
  replace: "",
  target: -1,
  casing: "Preserve case",
  format: "",
};

function formatCell(value: string, format: string) {
  if (format === "boolean") {
    if (/^(yes|true|1)$/i.test(value)) return "true";
    if (/^(no|false|0)$/i.test(value)) return "false";
  }
  if (format === "number" && /^[+-]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(value))
    return value.replaceAll(",", "");
  if (format === "mdy" || format === "dmy") {
    const match = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (match) {
      const month = match[format === "mdy" ? 1 : 2].padStart(2, "0");
      const day = match[format === "mdy" ? 2 : 1].padStart(2, "0");
      const iso = match[3] + "-" + month + "-" + day;
      const date = new Date(iso + "T00:00:00Z");
      if (Number.isFinite(+date) && date.toISOString().startsWith(iso))
        return iso;
    }
  }
  return value;
}

export type ColumnEdit = {
  action:
    | "Rename"
    | "Move left"
    | "Move right"
    | "Remove"
    | "Split"
    | "Merge with next";
  index: number;
  text: string;
};
export function editColumns(sheet: Sheet, edits: ColumnEdit[]) {
  return transformColumns(
    sheet,
    edits,
    sheet.headers.map((_, i) => i),
  ).result;
}
export function transformColumns(
  sheet: Sheet,
  edits: ColumnEdit[],
  indices: number[],
) {
  const origins = indices.slice();
  const result = edits.reduce(({ headers, rows }, { action, index, text }) => {
    const last = headers.length - 1;
    if (
      index > last ||
      index < 0 ||
      ((action === "Move right" || action === "Merge with next") &&
        index === last) ||
      (action === "Move left" && index === 0)
    )
      throw Error("Column selection changed. Undo the last column edit.");
    if (action === "Remove" && !last) throw Error("Keep at least one column.");
    if (action === "Split" && !text)
      throw Error("Enter a separator to split this column.");
    const size =
      action === "Split"
        ? rows.reduce((n, row) => Math.max(n, row[index].split(text).length), 1)
        : 1;
    // Track original column positions even after reordering. Derived fields have no single source.
    switch (action) {
      case "Move left":
      case "Move right":
        origins.splice(
          index + (action === "Move left" ? -1 : 1),
          0,
          ...origins.splice(index, 1),
        );
        break;
      case "Remove":
        origins.splice(index, 1);
        break;
      case "Merge with next":
        origins.splice(index, 2, -1);
        break;
      case "Split":
        origins.splice(index, 1, ...Array(size).fill(-1));
        break;
    }
    function transform(row: string[], header: boolean) {
      const next = row.slice();
      const value = row[index];
      switch (action) {
        case "Rename":
          if (header) next[index] = text;
          break;
        case "Move left":
        case "Move right":
          next.splice(index, 1);
          next.splice(index + (action === "Move left" ? -1 : 1), 0, value);
          break;
        case "Remove":
          next.splice(index, 1);
          break;
        case "Merge with next":
          next.splice(index, 2, value + text + row[index + 1]);
          break;
        case "Split": {
          const parts = value.split(text);
          return [
            ...row.slice(0, index),
            ...Array.from({ length: size }, (_, i) =>
              header ? value + " " + (i + 1) : (parts[i] ?? ""),
            ),
            ...row.slice(index + 1),
          ];
        }
      }
      return next;
    }
    return {
      headers: transform(headers, true),
      rows: rows.map((row) => transform(row, false)),
    };
  }, sheet);
  return { result, origins };
}
export function clean(sheet: Sheet, o: typeof defaults) {
  let changed = 0,
    blank = 0,
    repeated = 0;
  const seen = new Set<string>();
  const rows: string[][] = [];
  const alignment: (number | "Empty row" | "Duplicate")[] = [];
  for (const source of sheet.rows) {
    const row = source.map((cell, i) => {
      let v = cell;
      if (o.invisible) v = v.replace(/[\u200B\uFEFF]/g, "");
      if (o.trim) v = v.trim();
      if (o.spaces) v = v.replace(/[ \t]+/g, " ");
      if (o.target === -1 || o.target === i) {
        if (o.find) v = v.replaceAll(o.find, () => o.replace);
        if (o.casing === "Uppercase") v = v.toUpperCase();
        if (o.casing === "Lowercase") v = v.toLowerCase();
        if (o.casing === "Title case")
          v = v.toLowerCase().replace(/(^|\s)\p{L}/gu, (x) => x.toUpperCase());
        if (o.format) v = formatCell(v, o.format);
      }
      if (v !== cell) changed++;
      return v;
    });
    if (o.empty && row.every((v) => !v.trim())) {
      alignment.push("Empty row");
      blank++;
      continue;
    }
    if (o.duplicates) {
      const key = o.key < 0 ? JSON.stringify(row) : row[o.key];
      if (key && seen.has(key)) {
        alignment.push("Duplicate");
        repeated++;
        continue;
      }
      seen.add(key);
    }
    alignment.push(rows.length);
    rows.push(row);
  }
  const indices = sheet.headers
    .map((_, i) => i)
    .filter(
      (i) => !o.columns || !rows.length || rows.some((row) => row[i].trim()),
    );
  if (!indices.length)
    throw Error("All columns are empty. Keep empty columns to continue.");
  const headers = indices.map((i) =>
    o.normalize
      ? sheet.headers[i].trim().toLowerCase().replace(/\s+/g, "_")
      : sheet.headers[i],
  );
  const result = {
    headers,
    rows: rows.map((row) =>
      indices.map((i) => {
        if (!row[i] && o.fill) {
          changed++;
          return o.fill;
        }
        return row[i];
      }),
    ),
  };
  return {
    result,
    alignment,
    indices,
    changed,
    blank,
    repeated,
    removed: sheet.headers.length - indices.length,
  };
}

export type Change = {
  status: "Added" | "Removed" | "Modified" | "Unchanged";
  before?: string[];
  after?: string[];
  changed: boolean[];
};
export function compare(
  a: Sheet,
  b: Sheet,
  key: string,
  trim: boolean,
  fold: boolean,
  ignore: string[],
) {
  validate(a.headers);
  validate(b.headers);
  const normalize = (v: string) => {
    const text = trim ? v.trim() : v;
    return fold ? text.toLowerCase() : text;
  };
  const headers = [...new Set([...a.headers, ...b.headers])].filter(
    (h) => !ignore.includes(h) || h === key,
  );
  if (!headers.length) throw Error("Include at least one column.");
  function index(sheet: Sheet) {
    const positions = headers.map((h) => sheet.headers.indexOf(h));
    const k = sheet.headers.indexOf(key);
    const map = new Map<string, string[]>();
    sheet.rows.forEach((row, i) => {
      const id = key ? normalize(row[k]) : String(i);
      if (!id.trim() || map.has(id))
        throw Error(
          "Match values must be unique and nonempty in both files. Choose another column or match by row.",
        );
      map.set(
        id,
        positions.map((p) => row[p] ?? ""),
      );
    });
    return map;
  }
  const left = index(a),
    right = index(b);
  const schema = headers.map(
    (h) => !a.headers.includes(h) || !b.headers.includes(h),
  );
  const changes: Change[] = [];
  for (const id of new Set([...left.keys(), ...right.keys()])) {
    const before = left.get(id),
      after = right.get(id);
    const changed = headers.map(
      (_, i) =>
        !!before &&
        !!after &&
        (schema[i] || normalize(before[i]) !== normalize(after[i])),
    );
    changes.push({
      before,
      after,
      changed,
      status: !before
        ? "Added"
        : !after
          ? "Removed"
          : changed.includes(true)
            ? "Modified"
            : "Unchanged",
    });
  }
  return { headers, changes };
}
export function differences(headers: string[], changes: Change[]): Sheet {
  return {
    headers: [
      "Status",
      ...headers.flatMap((h) => [h + " (before)", h + " (after)"]),
    ],
    rows: changes
      .filter((c) => c.status !== "Unchanged")
      .map((c) => [
        c.status,
        ...headers.flatMap((_, i) => [c.before?.[i] ?? "", c.after?.[i] ?? ""]),
      ]),
  };
}
