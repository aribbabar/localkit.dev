import { parseRecords, type Sheet } from "./csv";

export type Issue = {
  severity: "Error" | "Warning";
  record: number;
  column: string;
  problem: string;
  value: string;
};
export type ValidationOptions = {
  empty: boolean;
  duplicates: boolean;
  types: boolean;
  key: number;
};
export const checks: ValidationOptions = {
  empty: true,
  duplicates: true,
  types: true,
  key: -1,
};
function kind(v: string) {
  if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(v)) return "number";
  if (/^(true|false)$/i.test(v)) return "boolean";
  if (
    /^\d{4}-\d\d-\d\d$/.test(v) &&
    Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString().startsWith(v)
  )
    return "date";
  return "text";
}
export function validateRecords(
  parsed: ReturnType<typeof parseRecords>,
  header: boolean,
  options: ValidationOptions,
) {
  const { rows, errors } = parsed;
  const width = rows[0]?.length ?? 0;
  const names = header
    ? rows[0]
    : Array.from({ length: width }, (_, i) => "Column " + (i + 1));
  const issues: Issue[] = errors.map((e) => ({
    severity: "Error",
    record: (e.row ?? 0) + 1,
    column: "—",
    problem: e.message,
    value: "",
  }));
  const headers = new Set<string>();
  names.forEach((name, i) => {
    if (!name.trim() || headers.has(name.trim()))
      issues.push({
        severity: "Error",
        record: 1,
        column: "#" + (i + 1),
        problem: !name.trim() ? "Missing header" : "Duplicate header",
        value: name,
      });
    headers.add(name.trim());
  });
  const start = header ? 1 : 0;
  const data = rows.slice(start);
  const expected = names.map((_, i) => {
    if (!options.types) return;
    const counts = new Map<string, number>();
    let total = 0;
    for (const row of data) {
      if (row.length !== width || !row[i].trim()) continue;
      const type = kind(row[i].trim());
      total++;
      counts.set(type, (counts.get(type) ?? 0) + 1);
    }
    return [...counts].find(
      ([, count]) => count >= 2 && count > total / 2,
    )?.[0];
  });
  const seen = new Map<string, number>(),
    keys = new Map<string, number>();
  data.forEach((row, index) => {
    const record = index + start + 1;
    function add(
      problem: string,
      value = "",
      i = -1,
      severity: Issue["severity"] = "Warning",
    ) {
      issues.push({
        severity,
        record,
        problem,
        column: i < 0 ? "—" : names[i] || "#" + (i + 1),
        value,
      });
    }
    if (row.every((v) => !v.trim())) {
      add("Empty record");
      return;
    }
    if (row.length !== width)
      add(
        "Expected " + width + " fields, found " + row.length,
        row.join(parsed.separator),
        -1,
        "Error",
      );
    const key = options.key;
    if (key >= 0) {
      const id = row[key];
      if (!id?.trim()) add("Missing key", "", key, "Error");
      else if (keys.has(id))
        add("Duplicate key from record " + keys.get(id), id, key, "Error");
      else keys.set(id, record);
    }
    if (options.duplicates) {
      const signature = JSON.stringify(row);
      if (seen.has(signature))
        add(
          "Duplicate of record " + seen.get(signature),
          row.join(parsed.separator),
        );
      else seen.set(signature, record);
    }
    row.forEach((v, i) => {
      if (!v.trim()) {
        if (options.empty && i !== key) add("Empty field", "", i);
      } else if (expected[i] && kind(v.trim()) !== expected[i])
        add("Expected " + expected[i], v, i);
    });
  });
  return issues.sort((a, b) => a.record - b.record);
}
export function issueReport(issues: Issue[]): Sheet {
  return {
    headers: ["Severity", "Record", "Column", "Issue", "Value"],
    rows: issues.map((i) => [
      i.severity,
      String(i.record),
      i.column,
      i.problem,
      i.value,
    ]),
  };
}
