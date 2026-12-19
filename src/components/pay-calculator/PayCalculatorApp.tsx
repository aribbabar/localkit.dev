import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react/dist/ssr/ArrowCounterClockwise";
import { CopySimpleIcon } from "@phosphor-icons/react/dist/ssr/CopySimple";
import { PencilSimpleIcon } from "@phosphor-icons/react/dist/ssr/PencilSimple";
import { TrendUpIcon } from "@phosphor-icons/react/dist/ssr/TrendUp";
import styles from "./PayCalculatorApp.module.css";
import shared from "../ui/Shared.module.css";
import { useRestorePreferences } from "../../hooks/useRestorePreferences";
import { useEffect, useState } from "react";
import {
  comparePayBreakdowns,
  derivePayBreakdown,
  normalizeNumericInput,
  type PayBreakdown,
  type PayInputMode,
} from "../../lib/pay";
import {
  DEFAULT_PAY_CALCULATOR_PREFERENCES,
  loadPayCalculatorPreferences,
  savePayCalculatorPreferences,
  type PayCalculatorPreferences,
  type PayCalculatorScenarioPreferences,
} from "./preferences";

type ScenarioId = "scenarioA" | "scenarioB";

interface SchedulePreset {
  id: string;
  label: string;
  hoursPerWeek: string;
  weeksPerYear: string;
}

interface ScenarioDerivedState {
  breakdown: PayBreakdown | null;
  errors: string[];
}

const SCHEDULE_PRESETS: SchedulePreset[] = [
  {
    id: "full-time",
    label: "Full-time",
    hoursPerWeek: "40",
    weeksPerYear: "52",
  },
  {
    id: "part-time",
    label: "Part-time",
    hoursPerWeek: "20",
    weeksPerYear: "52",
  },
  {
    id: "contract",
    label: "Contract",
    hoursPerWeek: "40",
    weeksPerYear: "50",
  },
];

const INPUT_LABELS: Record<PayInputMode, string> = {
  annual: "Annual pay",
  hourly: "Hourly pay",
};

const CURRENCY_FORMATTER = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const PAY_INPUT_FORMATTER = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 10,
});
const PERCENT_FORMATTER = new Intl.NumberFormat("en-US", {
  style: "percent",
  maximumFractionDigits: 2,
  signDisplay: "exceptZero",
});

function formatCurrency(value: number) {
  return CURRENCY_FORMATTER.format(value);
}

function formatEditableNumber(value: number) {
  if (!Number.isFinite(value)) return "";
  if (Number.isInteger(value)) return String(value);
  return value.toFixed(2).replace(/\.?0+$/, "");
}

function getScenarioSourceValue(
  scenario: PayCalculatorScenarioPreferences,
  inputMode: PayInputMode = scenario.lastEdited,
) {
  return inputMode === "annual" ? scenario.annualPay : scenario.hourlyPay;
}

function deriveScenarioState(
  scenario: PayCalculatorScenarioPreferences,
): ScenarioDerivedState {
  const errors: string[] = [];
  const sourceValue = getScenarioSourceValue(scenario);
  const amount = normalizeNumericInput(sourceValue);
  const hoursPerWeek = normalizeNumericInput(scenario.hoursPerWeek);
  const weeksPerYear = normalizeNumericInput(scenario.weeksPerYear);

  if (amount === null) {
    errors.push(
      `Enter a valid ${scenario.lastEdited === "annual" ? "annual salary" : "hourly rate"}.`,
    );
  }

  if (hoursPerWeek === null || hoursPerWeek <= 0) {
    errors.push("Hours per week must be greater than 0.");
  }

  if (weeksPerYear === null || weeksPerYear <= 0) {
    errors.push("Weeks per year must be greater than 0.");
  }

  let overtimeHoursPerWeek = 0;
  let overtimeMultiplier = 1.5;

  if (scenario.overtimeEnabled) {
    const parsedOvertimeHours = normalizeNumericInput(
      scenario.overtimeHoursPerWeek,
    );
    const parsedOvertimeMultiplier = normalizeNumericInput(
      scenario.overtimeMultiplier,
    );

    if (parsedOvertimeHours === null) {
      errors.push("Enter valid overtime hours.");
    } else {
      overtimeHoursPerWeek = parsedOvertimeHours;
    }

    if (parsedOvertimeMultiplier === null || parsedOvertimeMultiplier < 1) {
      errors.push("Overtime multiplier must be at least 1.");
    } else {
      overtimeMultiplier = parsedOvertimeMultiplier;
    }
  }

  if (
    errors.length > 0 ||
    amount === null ||
    hoursPerWeek === null ||
    weeksPerYear === null
  ) {
    return {
      breakdown: null,
      errors,
    };
  }

  return {
    breakdown: derivePayBreakdown({
      inputMode: scenario.lastEdited,
      amount,
      hoursPerWeek,
      weeksPerYear,
      overtimeEnabled: scenario.overtimeEnabled,
      overtimeHoursPerWeek,
      overtimeMultiplier,
    }),
    errors,
  };
}

function syncScenario(
  scenario: PayCalculatorScenarioPreferences,
): PayCalculatorScenarioPreferences {
  const derived = deriveScenarioState(scenario);
  const counterpartKey =
    scenario.lastEdited === "annual" ? "hourlyPay" : "annualPay";

  if (!derived.breakdown) {
    if (scenario[counterpartKey] === "") return scenario;
    return {
      ...scenario,
      [counterpartKey]: "",
    };
  }

  const counterpartValue =
    scenario.lastEdited === "annual"
      ? formatEditableNumber(derived.breakdown.hourly)
      : formatEditableNumber(derived.breakdown.annual);

  if (scenario[counterpartKey] === counterpartValue) {
    return scenario;
  }

  return {
    ...scenario,
    [counterpartKey]: counterpartValue,
  };
}

const defaults = DEFAULT_PAY_CALCULATOR_PREFERENCES;
type Scenario = PayCalculatorScenarioPreferences;

function displayMode(scenario: Scenario) {
  return scenario.displayMode ?? scenario.lastEdited;
}

export default function PayCalculatorApp() {
  const [settings, setSettings] = useState<PayCalculatorPreferences>(defaults);
  const ready = useRestorePreferences(
    loadPayCalculatorPreferences,
    setSettings,
  );
  useEffect(() => {
    if (ready) savePayCalculatorPreferences(settings);
  }, [settings, ready]);
  const { compareMode, scenarioA, scenarioB } = settings;
  const a = deriveScenarioState(scenarioA);
  const b = deriveScenarioState(scenarioB);
  const comparison =
    compareMode && a.breakdown && b.breakdown
      ? comparePayBreakdowns(a.breakdown, b.breakdown)
      : null;

  function update(key: ScenarioId, value: Scenario) {
    setSettings((previous) => ({ ...previous, [key]: value }));
  }
  function copyA() {
    setSettings({
      ...settings,
      scenarioB: { ...scenarioA, name: scenarioB.name },
    });
  }
  function selectView(compare: boolean) {
    if (compare === compareMode) return;
    const firstComparison =
      compare &&
      !settings.hasCompared &&
      JSON.stringify(scenarioB) === JSON.stringify(defaults.scenarioB);
    setSettings({
      ...settings,
      compareMode: compare,
      hasCompared: true,
      scenarioB: firstComparison
        ? { ...scenarioA, name: undefined }
        : scenarioB,
    });
  }

  return (
    <div className={styles.calculator}>
      <div className={styles.toolbar}>
        <div
          role="group"
          aria-label="Calculator view"
          className={shared.segments}
        >
          <button
            className={styles.segment}
            aria-pressed={!compareMode}
            onClick={() => selectView(false)}
          >
            Single
          </button>
          <button
            className={styles.segment}
            aria-pressed={compareMode}
            onClick={() => selectView(true)}
          >
            Compare
          </button>
        </div>
        <div className={styles.actions}>
          {compareMode && (
            <button onClick={copyA} className={styles.action}>
              <CopySimpleIcon size={16} aria-hidden="true" />
              Copy A to B
            </button>
          )}
          <button
            onClick={() => setSettings(defaults)}
            className={styles.action}
            title="Reset defaults"
          >
            <ArrowCounterClockwiseIcon size={16} aria-hidden="true" />
            Reset
          </button>
        </div>
      </div>

      {compareMode && (
        <div className={styles.summary} aria-live="polite">
          <div className={styles.summaryTitle}>
            <span>B vs A</span>
            <strong>
              {!comparison
                ? "—"
                : comparison.higherScenario === "equal"
                  ? "Equal annual pay"
                  : (comparison.higherScenario === "a"
                      ? scenarioA.name?.trim() || "Scenario A"
                      : scenarioB.name?.trim() || "Scenario B") + " pays more"}
            </strong>
          </div>
          <dl className={styles.differences}>
            <Metric
              label={
                <>
                  Annual<span className={styles.suffix}> difference</span>
                </>
              }
              value={difference(comparison?.annualDifference)}
            />
            <Metric
              label={
                <>
                  Monthly<span className={styles.suffix}> difference</span>
                </>
              }
              value={difference(comparison?.monthlyDifference)}
            />
            <Metric
              label="Change"
              value={
                comparison?.percentAnnualDifference == null
                  ? "—"
                  : PERCENT_FORMATTER.format(
                      comparison.percentAnnualDifference / 100,
                    )
              }
            />
          </dl>
        </div>
      )}
      <div className={compareMode ? styles.compare : styles.single}>
        <ScenarioPanel
          id="A"
          comparing={compareMode}
          scenario={scenarioA}
          derived={a}
          higher={comparison?.higherScenario === "a"}
          onChange={(value) => update("scenarioA", value)}
        />
        {compareMode && (
          <ScenarioPanel
            id="B"
            comparing
            scenario={scenarioB}
            derived={b}
            higher={comparison?.higherScenario === "b"}
            onChange={(value) => update("scenarioB", value)}
          />
        )}
      </div>
    </div>
  );
}

function difference(amount?: number) {
  if (amount === undefined) return "—";
  return (amount > 0 ? "+" : "") + formatCurrency(amount);
}

function Metric({ label, value }: { label: React.ReactNode; value: string }) {
  return (
    <div className={styles.metric}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function Results({
  mode,
  pay,
}: {
  mode: PayInputMode;
  pay: PayBreakdown | null;
}) {
  const annual = mode === "hourly";
  return (
    <dl
      className={styles.results}
      aria-label="Gross pay breakdown"
      aria-live="polite"
    >
      <Metric
        label={annual ? "Annual gross" : "Hourly rate"}
        value={pay ? formatCurrency(annual ? pay.annual : pay.hourly) : "—"}
      />
      <Metric label="Weekly" value={pay ? formatCurrency(pay.weekly) : "—"} />
      <Metric
        label="Biweekly"
        value={pay ? formatCurrency(pay.biweekly) : "—"}
      />
      <Metric label="Monthly" value={pay ? formatCurrency(pay.monthly) : "—"} />
    </dl>
  );
}

interface PanelProps {
  id: "A" | "B";
  comparing: boolean;
  scenario: Scenario;
  derived: ScenarioDerivedState;
  higher: boolean;
  onChange: (value: Scenario) => void;
}

function ScenarioPanel({
  id,
  comparing,
  scenario,
  derived,
  higher,
  onChange,
}: PanelProps) {
  const mode = displayMode(scenario);
  const [editingAmount, setEditingAmount] = useState(false);
  const fallback = "Scenario " + id;
  const amountKey = mode === "annual" ? "annualPay" : "hourlyPay";
  const amount = normalizeNumericInput(scenario[amountKey]);
  const activePreset = SCHEDULE_PRESETS.find(
    (preset) =>
      normalizeNumericInput(scenario.hoursPerWeek) ===
        Number(preset.hoursPerWeek) &&
      normalizeNumericInput(scenario.weeksPerYear) ===
        Number(preset.weeksPerYear),
  );
  function edit(fields: Partial<Scenario>) {
    const next = {
      ...scenario,
      ...fields,
      lastEdited: mode,
      displayMode: undefined,
    };
    next.overtimeEnabled =
      next.overtimeHoursPerWeek.trim() !== "" &&
      normalizeNumericInput(next.overtimeHoursPerWeek) !== 0;
    onChange(syncScenario(next));
  }
  function selectMode(next: PayInputMode) {
    if (!derived.breakdown) {
      onChange(
        syncScenario({
          ...scenario,
          lastEdited: next,
          displayMode: undefined,
          [next === "annual" ? "annualPay" : "hourlyPay"]: scenario[amountKey],
        }),
      );
    } else {
      onChange({ ...scenario, displayMode: next });
    }
  }

  return (
    <section
      aria-label={comparing ? fallback : "Pay calculator"}
      className={styles.scenario}
      data-higher={higher}
    >
      {comparing && (
        <div className={styles.scenarioHeader}>
          <span className={styles.letter}>{id}</span>
          <label className={styles.rename}>
            <input
              aria-label={fallback + " name"}
              placeholder={fallback}
              value={scenario.name ?? ""}
              maxLength={40}
              onChange={(e) => onChange({ ...scenario, name: e.target.value })}
              onBlur={(e) =>
                onChange({ ...scenario, name: e.target.value.trim() })
              }
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing)
                  e.currentTarget.blur();
              }}
            />
            <PencilSimpleIcon size={15} aria-hidden="true" />
          </label>
          {higher && (
            <span className={styles.winner}>
              <TrendUpIcon size={16} aria-hidden="true" />
              Higher pay
            </span>
          )}
        </div>
      )}
      <div className={styles.editor}>
        <div className={styles.top}>
          <div className={styles.pay}>
            <div className={styles.payHeader}>
              <label htmlFor={"pay-" + id}>
                Gross pay <span>USD</span>
              </label>
              <div
                className={shared.segments}
                role="group"
                aria-label="Pay basis"
              >
                {(["hourly", "annual"] as const).map((key) => (
                  <button
                    key={key}
                    aria-pressed={mode === key}
                    className={styles.segment}
                    onClick={() => selectMode(key)}
                  >
                    {key === "hourly" ? "Hourly" : "Annual"}
                  </button>
                ))}
              </div>
            </div>
            <div className={styles.amount}>
              <span>$</span>
              <input
                id={"pay-" + id}
                inputMode="decimal"
                aria-label={INPUT_LABELS[mode]}
                placeholder="0"
                value={
                  editingAmount || amount === null
                    ? scenario[amountKey]
                    : PAY_INPUT_FORMATTER.format(amount)
                }
                onBlur={() => setEditingAmount(false)}
                onChange={(e) => {
                  setEditingAmount(true);
                  edit({ [amountKey]: e.target.value });
                }}
              />
              <span>{mode === "annual" ? "/yr" : "/hr"}</span>
            </div>
          </div>
          <div className={styles.schedule}>
            <span>Schedule</span>
            <div
              className={styles.presets}
              role="group"
              aria-label="Schedule presets"
            >
              {SCHEDULE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  aria-pressed={activePreset === preset}
                  onClick={() =>
                    activePreset !== preset &&
                    edit({
                      hoursPerWeek: preset.hoursPerWeek,
                      weeksPerYear: preset.weeksPerYear,
                    })
                  }
                >
                  {preset.label}{" "}
                  <span>
                    {preset.hoursPerWeek}×{preset.weeksPerYear}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className={styles.fields}>
          <Field
            label="Hours / week"
            value={scenario.hoursPerWeek}
            change={(hoursPerWeek) => edit({ hoursPerWeek })}
          />
          <Field
            label="Paid weeks / year"
            value={scenario.weeksPerYear}
            change={(weeksPerYear) => edit({ weeksPerYear })}
          />
          <Field
            label="Overtime hrs / week"
            value={scenario.overtimeHoursPerWeek}
            change={(overtimeHoursPerWeek) => edit({ overtimeHoursPerWeek })}
          />
          <Field
            label="Multiplier"
            suffix="×"
            value={scenario.overtimeMultiplier}
            disabled={
              (normalizeNumericInput(scenario.overtimeHoursPerWeek) ?? 0) <= 0
            }
            change={(overtimeMultiplier) => edit({ overtimeMultiplier })}
          />
        </div>
        {derived.errors.length > 0 && (
          <p role="alert" className={styles.error}>
            {derived.errors.join(" ")}
          </p>
        )}
      </div>
      <Results mode={mode} pay={derived.breakdown} />
    </section>
  );
}

function Field({
  label,
  value,
  change,
  disabled,
  suffix,
}: {
  label: string;
  value: string;
  change: (value: string) => void;
  disabled?: boolean;
  suffix?: string;
}) {
  return (
    <label className={styles.field}>
      <span>{label}</span>
      <span className={styles.numeric}>
        <input
          inputMode="decimal"
          aria-label={label}
          value={value}
          placeholder="0"
          disabled={disabled}
          onChange={(event) => change(event.target.value)}
        />
        {suffix && <span aria-hidden="true">{suffix}</span>}
      </span>
    </label>
  );
}
