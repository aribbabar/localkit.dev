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

export const statisticNames = [
  "Minimum",
  "Maximum",
  "Mean",
  "Median",
  "P25",
  "P75",
  "P95",
  "Population standard deviation",
];

function summarize(sorted: number[]) {
  const n = sorted.length;
  if (!n)
    return {
      stats: [],
      bins: [] as { lower: number; upper: number; count: number }[],
    };
  const min = sorted[0],
    max = sorted[n - 1];
  // Inclusive percentiles, interpolated between adjacent observations.
  function percentile(p: number) {
    const pos = p * (n - 1),
      i = Math.floor(pos);
    return sorted[i] + (pos - i) * (sorted[Math.ceil(pos)] - sorted[i]);
  }
  const mean = sorted.reduce((sum, value) => sum + (value - min), 0) / n + min;
  const deviation = Math.sqrt(
    sorted.reduce((sum, value) => sum + (value - mean) ** 2, 0) / n,
  );
  const stats = [
    min,
    max,
    mean,
    percentile(0.5),
    percentile(0.25),
    percentile(0.75),
    percentile(0.95),
    deviation,
  ];
  const size = min === max ? 1 : 10;
  const edge = (i: number) =>
    i === size ? max : min + (max - min) * (i / size);
  let cursor = 0;
  const bins = Array.from({ length: size }, (_, i) => {
    const upper = edge(i + 1),
      start = cursor;
    while (cursor < n && (i === size - 1 || sorted[cursor] < upper)) cursor++;
    return { lower: edge(i), upper, count: cursor - start };
  });
  return { stats, bins };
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
    const repeated = values.length - distinct;
    return {
      name,
      type,
      missing,
      distinct,
      repeated,
      ...summarize(numbers),
      top: mostFrequent(counts),
    };
  });
  const report = {
    headers: [
      "Column",
      "Type",
      "Present",
      "Missing",
      "Distinct",
      ...statisticNames,
      "Repeated values",
    ],
    rows: columns.map((c) =>
      [
        c.name,
        c.type,
        sheet.rows.length - c.missing,
        c.missing,
        c.distinct,
        ...(c.stats.length ? c.stats : statisticNames.map(() => "")),
        c.repeated,
      ].map(String),
    ),
  };
  return { columns, duplicates, report, total: sheet.rows.length };
}
