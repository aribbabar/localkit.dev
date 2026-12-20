import ui from "../ui/Shared.module.css";
import s from "./CsvApp.module.css";
import SegmentedControl from "../ui/SegmentedControl";
import { useState, useMemo } from "react";
import CleanPreview from "./CleanPreview";
import {
  clean,
  transformColumns,
  csv,
  defaults,
  type ColumnEdit,
} from "../../lib/csv";
import { Check, Delimiter, Save, attempt, type SheetProps } from "./Workspace";
export default function Cleaner({ sheet, header }: SheetProps) {
  const [o, set] = useState(defaults);

  const [delimiter, sep] = useState(",");
  const [bom, setBom] = useState(false);
  const [edits, apply] = useState<ColumnEdit[]>([]);
  const [edit, change] = useState<ColumnEdit>({
    action: header ? "Rename" : "Remove",
    index: 0,
    text: "",
  });
  const [baseHeaders, setBaseHeaders] = useState<string[]>([]);
  const { data, error } = useMemo(
    () =>
      attempt(() => {
        const cleaned = clean(sheet, o);
        if (
          edits.length &&
          JSON.stringify(baseHeaders) !== JSON.stringify(cleaned.result.headers)
        )
          throw Error(
            "The source columns changed. Undo column edits or restore the previous cleaning options.",
          );
        return {
          ...cleaned,
          base: cleaned.result.headers,
          ...transformColumns(cleaned.result, edits, cleaned.indices),
        };
      }),
    [sheet, o, edits, baseHeaders],
  );
  const check = (
    key:
      | "trim"
      | "spaces"
      | "invisible"
      | "empty"
      | "duplicates"
      | "columns"
      | "normalize",
    label: string,
  ) => (
    <Check label={label} value={o[key]} set={(v) => set({ ...o, [key]: v })} />
  );
  function column(key: "key" | "target", label: string) {
    return (
      <label className={ui.label}>
        {label}
        <select
          className={ui.select}
          value={o[key]}
          onChange={(e) => set({ ...o, [key]: Number(e.target.value) })}
        >
          <option value={-1}>All columns</option>
          {sheet.headers.map((h, i) => (
            <option value={i} key={i}>
              {h}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <div className={s.cleaner}>
      <aside className={ui.panel}>
        <div className={s.stack}>
          <div className={s.bar}>
            <h2 className={ui.heading}>Cleaning options</h2>
            <button
              className={s.link}
              onClick={() => {
                set(defaults);
                apply([]);
                change({ ...edit, index: 0, text: "" });
              }}
            >
              Reset
            </button>
          </div>
          {check("trim", "Trim whitespace")}
          {check("spaces", "Collapse repeated spaces")}
          {check("invisible", "Remove zero-width spaces")}
          {check("empty", "Remove empty rows")}
          {check("columns", "Remove empty columns")}
          {check("duplicates", "Remove duplicates")}
          {o.duplicates && column("key", "Keep first match by")}
          {header && check("normalize", "Use snake_case headers")}

          <section className={s.group}>
            <h2 className={ui.sectionTitle}>
              Text, formats and missing values
            </h2>
            <div className={s.editFields}>
              {column("target", "Apply text and format changes to")}
              <SegmentedControl
                label="Letter case"
                value={o.casing}
                onChange={(casing) => set({ ...o, casing })}
                options={[
                  { label: "As is", value: "Preserve case" },
                  { label: "Title", value: "Title case" },
                  { label: "UPPER", value: "Uppercase" },
                  { label: "lower", value: "Lowercase" },
                ]}
              />
              <select
                className={ui.select}
                aria-label="Normalize values"
                value={o.format}
                onChange={(e) => set({ ...o, format: e.target.value })}
              >
                <option value="">Keep original formats</option>
                <option value="mdy">M/D/YYYY → YYYY-MM-DD</option>
                <option value="dmy">D/M/YYYY → YYYY-MM-DD</option>
                <option value="number">1,234.56 → 1234.56</option>
                <option value="boolean">Yes/no or 1/0 → true/false</option>
              </select>
              {(["fill", "find", "replace"] as const).map((k, i) => (
                <input
                  key={k}
                  className={ui.input}
                  placeholder={
                    ["Fill all empty cells with", "Find text", "Replace with"][
                      i
                    ]
                  }
                  value={o[k]}
                  onChange={(e) => set({ ...o, [k]: e.target.value })}
                />
              ))}
            </div>
          </section>
        </div>
      </aside>
      <div className={s.stack}>
        <div className={s.bar}>
          <Delimiter value={delimiter} set={sep} />
          <Check label="UTF-8 with BOM" value={bom} set={setBom} />
          {data && (
            <Save
              transfer={{ delimiter, header }}
              name={delimiter === "\t" ? "cleaned.tsv" : "cleaned.csv"}
              get={() =>
                (bom ? "\uFEFF" : "") + csv(data.result, delimiter, header)
              }
            />
          )}
        </div>
        {error && <p role="alert">{error}</p>}
        {data && <CleanPreview sheet={sheet} data={data} />}
        <section className={ui.panel}>
          <h2 className={ui.sectionTitle}>Column edits ({edits.length})</h2>
          <div className={s.columnEdits}>
            {data && (
              <>
                <select
                  className={ui.select}
                  aria-label="Edit column"
                  value={edit.index}
                  onChange={(e) =>
                    change({ ...edit, index: Number(e.target.value) })
                  }
                >
                  {data.result.headers.map((h, i) => (
                    <option key={i} value={i}>
                      {i + 1}. {h}
                    </option>
                  ))}
                </select>
                <select
                  className={ui.select}
                  aria-label="Column action"
                  value={edit.action}
                  onChange={(e) =>
                    change({
                      ...edit,
                      action: e.target.value as ColumnEdit["action"],
                      text: "",
                    })
                  }
                >
                  {[
                    "Rename",
                    "Remove",
                    "Move left",
                    "Move right",
                    "Split",
                    "Merge with next",
                  ]
                    .filter((a) => header || a !== "Rename")
                    .map((a) => (
                      <option key={a}>{a}</option>
                    ))}
                </select>
                {["Rename", "Split", "Merge with next"].includes(
                  edit.action,
                ) && (
                  <input
                    className={ui.input}
                    value={edit.text}
                    onChange={(e) => change({ ...edit, text: e.target.value })}
                    placeholder={
                      edit.action === "Rename" ? "Column name" : "Separator"
                    }
                  />
                )}
                <button
                  className={ui.secondaryButton}
                  disabled={
                    edit.index >= data.result.headers.length ||
                    ((edit.action === "Split" || edit.action === "Rename") &&
                      !edit.text)
                  }
                  onClick={() => {
                    setBaseHeaders(data.base);
                    apply([...edits, edit]);

                    change({ ...edit, index: 0, text: "" });
                  }}
                >
                  Apply column edit
                </button>
              </>
            )}
            {edits.length > 0 && (
              <button
                className={s.link}
                onClick={() => {
                  apply(edits.slice(0, -1));
                  change({ ...edit, index: 0 });
                }}
              >
                Undo column edit
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
