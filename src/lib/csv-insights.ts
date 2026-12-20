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

function mostFrequent(counts: Map<string, number>) {
  const top: [string, number][] = [];
  for (const entry of counts) {
    if (top.length === 5 && entry[1] <= top[4][1]) continue;
    top.push(entry);
    top.sort((a, b) => b[1] - a[1]);
    if (top.length > 5) top.pop();
  }
  return top;
}

export function profile(sheet: Sheet) {
  const seen = new Set<string>();
  let duplicates = 0;
  for (const row of sheet.rows) {
    const key = JSON.stringify(row);
    if (seen.has(key)) duplicates++;
    else seen.add(key);
  }
  seen.clear();
  const columns = sheet.headers.map((name, i) => {
    const counts = new Map<string, number>();
    const values: string[] = [];
    for (const row of sheet.rows) {
      const value = row[i];
      if (!value.trim()) continue;
      values.push(value);
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    const missing = sheet.rows.length - values.length;
    const distinct = counts.size;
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
    return { name, type, missing, distinct, stats, top: mostFrequent(counts) };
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
  return { columns, duplicates, report, total: sheet.rows.length };
}
