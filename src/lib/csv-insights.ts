import type { Sheet } from "./csv";

export const actions = ["Keep", "Tokenize", "Redact", "Remove"] as const;
export type Action = (typeof actions)[number];

export function suggestedAction(header: string): Action {
  const words = header
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ");
  if (/\b(password|secret|token|ssn|credit card)\b/.test(words))
    return "Remove";
  if (
    /\b(id|uuid|name|fullname|firstname|lastname|username|user|email|e mail|phone|mobile|address|dob|birth|zip|postcode|ip)\b/.test(
      words,
    )
  )
    return "Tokenize";
  return "Keep";
}

export function anonymize(sheet: Sheet, rules: Action[]): Sheet {
  const columns = sheet.headers.flatMap((header, index) =>
    rules[index] === "Remove"
      ? []
      : [{ header, index, tokens: new Map<string, string>() }],
  );
  if (!columns.length) throw Error("Keep at least one column to export a CSV.");
  return {
    headers: columns.map((c) => c.header),
    rows: sheet.rows.map((row) =>
      columns.map(({ index, tokens }) => {
        const value = row[index];
        if (!value || rules[index] === "Keep") return value;
        if (rules[index] === "Redact") return "[redacted]";
        if (!tokens.has(value))
          tokens.set(
            value,
            "C" + (index + 1) + "-" + String(tokens.size + 1).padStart(3, "0"),
          );
        return tokens.get(value)!;
      }),
    ),
  };
}

// Preserve padded IDs and numbers outside normal spreadsheet precision as text.
export function numeric(value: string) {
  return (
    /^-?(0|[1-9]\d*)(\.\d+)?$/.test(value) &&
    value.replace(/\D/g, "").length <= 15
  );
}

export function distribution(rows: string[][], i: number) {
  const counts = new Map<string, number>();
  for (const row of rows)
    if (row[i].trim()) counts.set(row[i], (counts.get(row[i]) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 5);
}

export function profile(sheet: Sheet) {
  const duplicates =
    sheet.rows.length -
    new Set(sheet.rows.map((row) => JSON.stringify(row))).size;
  const columns = sheet.headers.map((name, i) => {
    const values = sheet.rows.map((row) => row[i]).filter((v) => v.trim());
    const missing = sheet.rows.length - values.length;
    const distinct = new Set(values).size;
    const type = !values.length
      ? "Empty"
      : values.every(numeric)
        ? "Number"
        : values.every((v) => /^(true|false)$/i.test(v))
          ? "Boolean"
          : values.every(
                (v) =>
                  /^\d{4}-\d\d-\d\d$/.test(v) &&
                  Number.isFinite(Date.parse(v)) &&
                  new Date(v).toISOString().startsWith(v),
              )
            ? "Date"
            : "Text";
    const numbers =
      type === "Number" ? values.map(Number).sort((a, b) => a - b) : [];
    const half = Math.floor(numbers.length / 2);
    const stats = numbers.length
      ? [
          numbers[0],
          numbers[numbers.length - 1],
          numbers.reduce((a, b) => a + b, 0) / numbers.length,
          (numbers[half] + numbers[numbers.length - 1 - half]) / 2,
        ]
      : [];
    return { name, type, missing, distinct, stats };
  });
  const report = {
    headers: [
      "Column",
      "Type",
      "Present",
      "Missing",
      "Distinct",
      "Minimum",
      "Maximum",
      "Mean",
      "Median",
    ],
    rows: columns.map((c) =>
      [
        c.name,
        c.type,
        sheet.rows.length - c.missing,
        c.missing,
        c.distinct,
        ...(c.stats.length ? c.stats : ["", "", "", ""]),
      ].map(String),
    ),
  };
  return { columns, duplicates, report };
}
