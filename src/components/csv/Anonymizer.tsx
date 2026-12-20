import { useMemo, useState } from "react";
import {
  actions,
  anonymize,
  suggestedAction,
  type Action,
} from "../../lib/csv-insights";
import { csv } from "../../lib/csv";
import { attempt, Preview, Save, type SheetProps } from "./Workspace";
import SegmentedControl from "../ui/SegmentedControl";
import ui from "../ui/Shared.module.css";
import s from "./CsvApp.module.css";
import styles from "./Insights.module.css";

export default function Anonymizer({ sheet, header }: SheetProps) {
  const defaults = () => sheet.headers.map(suggestedAction);
  const [rules, setRules] = useState(defaults);
  const [view, setView] = useState("Masked");
  const result = useMemo(
    () => attempt(() => anonymize(sheet, rules)),
    [sheet, rules],
  );
  const output = result.data;
  const changed = rules.filter((r) => r !== "Keep").length;
  return (
    <>
      <section className={ui.panel}>
        <div className={s.bar}>
          <h2 className={ui.heading}>Column rules</h2>
          <button className={s.link} onClick={() => setRules(defaults())}>
            Reset suggestions
          </button>
        </div>
        <div className={styles.fields}>
          {sheet.headers.map((name, i) => (
            <label key={i} className={ui.label}>
              {name || "Column " + (i + 1)}
              <select
                className={ui.select}
                value={rules[i]}
                onChange={(e) =>
                  setRules(
                    rules.map((rule, j) =>
                      j === i ? (e.target.value as Action) : rule,
                    ),
                  )
                }
              >
                {actions.map((action) => (
                  <option key={action}>{action}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <p className={s.note}>
          Tokens repeat for matching values in each column. Review headers and
          retained data before sharing. These rules can’t guarantee anonymity.
        </p>
      </section>
      <div className={s.bar}>
        <SegmentedControl
          label="Preview"
          options={["Masked", "Original"]}
          value={view}
          onChange={setView}
        />
        <span className={s.note}>
          {changed} of {rules.length} columns changed
        </span>
        {output && changed > 0 && (
          <Save
            transfer={{ delimiter: ",", header }}
            name="masked.csv"
            get={() => csv(output, ",", header)}
          />
        )}
      </div>
      {view === "Original" ? (
        <Preview sheet={sheet} />
      ) : output ? (
        <div className={styles.masked}>
          <Preview sheet={output} />
        </div>
      ) : null}
      {result.error && <p role="alert">{result.error}</p>}
      {!changed && (
        <p role="alert">Choose a column to tokenize, redact or remove.</p>
      )}
    </>
  );
}
