import { validate, type Sheet } from "./csv";
import { numeric } from "./csv-insights";

export const dialects = ["PostgreSQL", "MySQL", "SQLite"] as const;
export type Dialect = (typeof dialects)[number];
export function toSql(
  sheet: Sheet,
  options: {
    dialect: Dialect;
    table: string;
    create: boolean;
    nulls: boolean;
    infer: boolean;
  },
) {
  const { dialect, table, create, nulls, infer } = options;
  const mysql = dialect === "MySQL";
  const quote = mysql ? String.fromCharCode(96) : '"';
  function identifier(name: string) {
    if (!name.trim() || /[\0\r\n]/.test(name))
      throw Error(
        "Use nonempty table and column names without line breaks or null characters.",
      );
    if (
      (dialect === "PostgreSQL" &&
        new TextEncoder().encode(name).length > 63) ||
      (mysql && ([...name].length > 64 || name.endsWith(" ")))
    )
      throw Error(
        "Shorten the table or column names and remove trailing spaces.",
      );
    return quote + name.replaceAll(quote, quote + quote) + quote;
  }
  validate(
    sheet.headers.map((h) => (dialect === "PostgreSQL" ? h : h.toLowerCase())),
  );
  const target = identifier(table);
  const fields = sheet.headers.map(identifier);
  const types = fields.map((_, i) => {
    const text = mysql ? "LONGTEXT" : "TEXT";
    if (!infer) return text;
    const values = sheet.rows
      .map((r) => r[i])
      .filter((v) => !nulls || v !== "");
    if (!values.length || !values.every(numeric)) return text;
    if (values.every((v) => !v.includes("."))) return "BIGINT";
    return mysql ? "DECIMAL(30,15)" : "NUMERIC";
  });
  function literal(value: string, i: number) {
    if (!value && nulls) return "NULL";
    if (types[i] !== "TEXT" && types[i] !== "LONGTEXT") return value;
    if (value.includes("\0"))
      throw Error("Remove null characters before exporting SQL.");
    if (mysql && value.includes("\\")) {
      const bytes = new TextEncoder().encode(value);
      return (
        "CONVERT(X'" +
        Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("") +
        "' USING utf8mb4)"
      );
    }
    const prefix = dialect === "PostgreSQL" && value.includes("\\") ? "E" : "";
    return (
      prefix +
      "'" +
      (prefix ? value.replaceAll("\\", "\\\\") : value).replaceAll("'", "''") +
      "'"
    );
  }
  const statements: string[] = [];
  if (create)
    statements.push(
      "CREATE TABLE " +
        target +
        " (\n" +
        fields.map((field, i) => "  " + field + " " + types[i]).join(",\n") +
        "\n);",
    );
  for (let start = 0; start < sheet.rows.length; start += 100) {
    const tuples = sheet.rows
      .slice(start, start + 100)
      .map((row) => "  (" + row.map(literal).join(", ") + ")");
    statements.push(
      "INSERT INTO " +
        target +
        " (" +
        fields.join(", ") +
        ") VALUES\n" +
        tuples.join(",\n") +
        ";",
    );
  }
  if (!statements.length)
    throw Error("Include CREATE TABLE or add at least one data row.");
  return statements.join("\n\n");
}
