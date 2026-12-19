import styles from "./PayCalculatorApp.module.css";
import shared from "../ui/Shared.module.css";
import { useRestorePreferences } from "../../hooks/useRestorePreferences";
import { useEffect, useMemo, useState } from "react";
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
  sourceLabel: string;
}

const SCHEDULE_PRESETS: SchedulePreset[] = [
  {
    id: "full-time",
    label: "Full-time 40x52",
    hoursPerWeek: "40",
    weeksPerYear: "52",
  },
  {
    id: "part-time",
    label: "Part-time 20x52",
    hoursPerWeek: "20",
    weeksPerYear: "52",
  },
  {
    id: "contract",
    label: "Contract 40x50",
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
  maximumFractionDigits: 2,
});

const PERCENT_FORMATTER = new Intl.NumberFormat("en-US", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function formatCurrency(value: number) {
  return CURRENCY_FORMATTER.format(value);
}

function formatPercent(value: number) {
  return PERCENT_FORMATTER.format(value / 100);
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
      sourceLabel: INPUT_LABELS[scenario.lastEdited],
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
    sourceLabel: INPUT_LABELS[scenario.lastEdited],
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

function areScenariosEqual(
  left: PayCalculatorScenarioPreferences,
  right: PayCalculatorScenarioPreferences,
) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function ResultGrid({
  breakdown,
  accentClass,
}: {
  breakdown: PayBreakdown;
  accentClass: "teal" | "blue";
}) {
  return (
    <div className={styles.overview}>
      <ResultStat
        label="Hourly"
        value={formatCurrency(breakdown.hourly)}
        accentClass={accentClass}
      />
      <ResultStat
        label="Weekly"
        value={formatCurrency(breakdown.weekly)}
        accentClass={accentClass}
      />
      <ResultStat
        label="Biweekly"
        value={formatCurrency(breakdown.biweekly)}
        accentClass={accentClass}
      />
      <ResultStat
        label="Monthly"
        value={formatCurrency(breakdown.monthly)}
        accentClass={accentClass}
      />
      <ResultStat
        label="Annual"
        value={formatCurrency(breakdown.annual)}
        accentClass={accentClass}
      />
    </div>
  );
}

export default function PayCalculatorApp() {
  const savedPreferences = DEFAULT_PAY_CALCULATOR_PREFERENCES;
  const [compareMode, setCompareMode] = useState(savedPreferences.compareMode);
  const [scenarioA, setScenarioA] = useState(() =>
    syncScenario(savedPreferences.scenarioA),
  );
  const [scenarioB, setScenarioB] = useState(() =>
    syncScenario(savedPreferences.scenarioB),
  );

  const derivedA = useMemo(() => deriveScenarioState(scenarioA), [scenarioA]);
  const derivedB = useMemo(() => deriveScenarioState(scenarioB), [scenarioB]);
  const comparison = useMemo(() => {
    if (!compareMode || !derivedA.breakdown || !derivedB.breakdown) {
      return null;
    }

    return comparePayBreakdowns(derivedA.breakdown, derivedB.breakdown);
  }, [compareMode, derivedA.breakdown, derivedB.breakdown]);

  const preferencesReady = useRestorePreferences(
    loadPayCalculatorPreferences,
    (value) => {
      setCompareMode(value.compareMode);
      setScenarioA(value.scenarioA);
      setScenarioB(value.scenarioB);
    },
  );
  useEffect(() => {
    if (!preferencesReady) return;
    savePayCalculatorPreferences({
      compareMode,
      scenarioA,
      scenarioB,
    });
  }, [preferencesReady, compareMode, scenarioA, scenarioB]);

  function updateScenario(
    scenarioId: ScenarioId,
    updater: (
      previous: PayCalculatorScenarioPreferences,
    ) => PayCalculatorScenarioPreferences,
  ) {
    const setter = scenarioId === "scenarioA" ? setScenarioA : setScenarioB;
    setter((previous) => syncScenario(updater(previous)));
  }

  function updatePayInput(
    scenarioId: ScenarioId,
    inputMode: PayInputMode,
    value: string,
  ) {
    updateScenario(scenarioId, (previous) => ({
      ...previous,
      annualPay: inputMode === "annual" ? value : previous.annualPay,
      hourlyPay: inputMode === "hourly" ? value : previous.hourlyPay,
      lastEdited: inputMode,
    }));
  }

  function updateScenarioField(
    scenarioId: ScenarioId,
    key: keyof PayCalculatorScenarioPreferences,
    value: string | boolean,
  ) {
    updateScenario(scenarioId, (previous) => ({
      ...previous,
      [key]: value,
    }));
  }

  function applyPreset(scenarioId: ScenarioId, preset: SchedulePreset) {
    updateScenario(scenarioId, (previous) => ({
      ...previous,
      hoursPerWeek: preset.hoursPerWeek,
      weeksPerYear: preset.weeksPerYear,
    }));
  }

  function handleToggleCompare() {
    const nextValue = !compareMode;
    if (
      nextValue &&
      areScenariosEqual(scenarioB, DEFAULT_PAY_CALCULATOR_PREFERENCES.scenarioB)
    ) {
      setScenarioB(syncScenario({ ...scenarioA }));
    }
    setCompareMode(nextValue);
  }

  function copyScenarioAToB() {
    setScenarioB(syncScenario({ ...scenarioA }));
  }

  function resetToDefaults() {
    setCompareMode(DEFAULT_PAY_CALCULATOR_PREFERENCES.compareMode);
    setScenarioA(
      syncScenario({ ...DEFAULT_PAY_CALCULATOR_PREFERENCES.scenarioA }),
    );
    setScenarioB(
      syncScenario({ ...DEFAULT_PAY_CALCULATOR_PREFERENCES.scenarioB }),
    );
  }

  const winnerLabel = comparison
    ? comparison.higherScenario === "equal"
      ? "Both scenarios pay the same."
      : comparison.higherScenario === "b"
        ? `Scenario B pays ${formatCurrency(
            comparison.annualDifference,
          )} more annually.`
        : `Scenario A pays ${formatCurrency(
            Math.abs(comparison.annualDifference),
          )} more annually.`
    : null;

  return (
    <div className={shared.sections}>
      <div className={styles.panel}>
        <div className={styles.header}>
          <div className={styles.intro}>
            <p className={styles.eyebrow}>Gross Pay Calculator</p>
            <h2 className={styles.title}>
              Convert hourly and annual pay, then compare the offer against your
              current setup.
            </h2>
            <p className={styles.summary}>
              Weekly pay uses your configured schedule. Biweekly and monthly
              cards stay calendar-based so pay period comparisons stay
              intuitive.
            </p>
          </div>

          <div className={shared.options}>
            <button
              type="button"
              onClick={handleToggleCompare}
              className={`${styles.compare} ${
                compareMode ? styles.selected : styles.idle
              }`}
            >
              <ToggleGlyph enabled={compareMode} />
              Compare another pay
            </button>
            {compareMode && (
              <button
                type="button"
                onClick={copyScenarioAToB}
                className={styles.reset}
              >
                Copy A to B
              </button>
            )}
            <button
              type="button"
              onClick={resetToDefaults}
              className={styles.reset}
            >
              Reset defaults
            </button>
          </div>
        </div>
      </div>

      <div className={`${styles.layout} ${compareMode ? styles.dual : ""}`}>
        <ScenarioPanel
          accentClass="teal"
          description="Use this as your baseline compensation."
          derived={derivedA}
          onApplyPreset={(preset) => applyPreset("scenarioA", preset)}
          onFieldChange={(key, value) =>
            updateScenarioField("scenarioA", key, value)
          }
          onPayInputChange={(mode, value) =>
            updatePayInput("scenarioA", mode, value)
          }
          presets={SCHEDULE_PRESETS}
          scenario={scenarioA}
          title="Scenario A"
        />

        {compareMode && (
          <ScenarioPanel
            accentClass="blue"
            description="Use this for the competing offer or alternate schedule."
            derived={derivedB}
            onApplyPreset={(preset) => applyPreset("scenarioB", preset)}
            onFieldChange={(key, value) =>
              updateScenarioField("scenarioB", key, value)
            }
            onPayInputChange={(mode, value) =>
              updatePayInput("scenarioB", mode, value)
            }
            presets={SCHEDULE_PRESETS}
            scenario={scenarioB}
            title="Scenario B"
          />
        )}
      </div>

      {compareMode && comparison && (
        <div className={styles.results}>
          <div className={styles.breakdown}>
            <div>
              <p className={styles.caption}>Comparison</p>
              <h3 className={styles.title}>{winnerLabel}</h3>
              <p className={styles.description}>
                {comparison.percentAnnualDifference === null
                  ? "Percent difference is unavailable when Scenario A has no annual pay."
                  : `${
                      comparison.higherScenario === "a"
                        ? "Scenario A"
                        : comparison.higherScenario === "b"
                          ? "Scenario B"
                          : "Neither scenario"
                    } is ${formatPercent(
                      Math.abs(comparison.percentAnnualDifference),
                    )} relative to Scenario A.`}
              </p>
            </div>

            <div className={styles.metrics}>
              <ResultStat
                label="Annual delta"
                value={formatCurrency(comparison.annualDifference)}
                accentClass="blue"
              />
              <ResultStat
                label="Hourly delta"
                value={formatCurrency(comparison.hourlyDifference)}
                accentClass="blue"
              />
              <ResultStat
                label="Percent delta"
                value={
                  comparison.percentAnnualDifference === null
                    ? "N/A"
                    : formatPercent(comparison.percentAnnualDifference)
                }
                accentClass="blue"
              />
            </div>
          </div>

          <div className={styles.totals}>
            <DeltaStat
              label="Weekly difference"
              value={comparison.weeklyDifference}
            />
            <DeltaStat
              label="Biweekly difference"
              value={comparison.biweeklyDifference}
            />
            <DeltaStat
              label="Monthly difference"
              value={comparison.monthlyDifference}
            />
            <DeltaStat
              label="Annual difference"
              value={comparison.annualDifference}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function ScenarioPanel({
  accentClass,
  description,
  derived,
  onApplyPreset,
  onFieldChange,
  onPayInputChange,
  presets,
  scenario,
  title,
}: {
  accentClass: "teal" | "blue";
  description: string;
  derived: ScenarioDerivedState;
  onApplyPreset: (preset: SchedulePreset) => void;
  onFieldChange: (
    key: keyof PayCalculatorScenarioPreferences,
    value: string | boolean,
  ) => void;
  onPayInputChange: (mode: PayInputMode, value: string) => void;
  presets: SchedulePreset[];
  scenario: PayCalculatorScenarioPreferences;
  title: string;
}) {
  const accent =
    accentClass === "blue"
      ? {
          badge: styles.blueBadge,
          active: styles.blueActive,
          button: styles.blueButton,
        }
      : {
          badge: styles.tealBadge,
          active: styles.tealActive,
          button: styles.tealButton,
        };

  return (
    <section className={styles.scenario}>
      <div className={styles.scenarioHeader}>
        <div>
          <div className={`${styles.badge} ${accent.badge}`}>{title}</div>
          <p className={styles.detail}>{description}</p>
        </div>

        <div className={shared.options}>
          {presets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onApplyPreset(preset)}
              className={`${styles.action} ${accent.button}`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.fields}>
        <MoneyInput
          accentClass={accentClass}
          active={scenario.lastEdited === "annual"}
          label="Annual pay"
          onChange={(value) => onPayInputChange("annual", value)}
          sourceLabel={derived.sourceLabel}
          value={scenario.annualPay}
        />
        <MoneyInput
          accentClass={accentClass}
          active={scenario.lastEdited === "hourly"}
          label="Hourly pay"
          onChange={(value) => onPayInputChange("hourly", value)}
          sourceLabel={derived.sourceLabel}
          value={scenario.hourlyPay}
        />
      </div>

      <div className={styles.options}>
        <TextField
          accentClass={accentClass}
          label="Hours per week"
          onChange={(value) => onFieldChange("hoursPerWeek", value)}
          placeholder="40"
          value={scenario.hoursPerWeek}
        />
        <TextField
          accentClass={accentClass}
          label="Weeks per year"
          onChange={(value) => onFieldChange("weeksPerYear", value)}
          placeholder="52"
          value={scenario.weeksPerYear}
        />
      </div>

      <div
        className={`${styles.settings} ${
          scenario.overtimeEnabled ? accent.active : styles.neutral
        }`}
      >
        <div className={styles.toolbar}>
          <div>
            <p className={shared.title}>Overtime</p>
            <p className={shared.hint}>
              Add overtime hours per week on top of the base schedule.
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              onFieldChange("overtimeEnabled", !scenario.overtimeEnabled)
            }
            className={`${styles.toggle} ${
              scenario.overtimeEnabled ? accent.badge : styles.inactive
            }`}
          >
            <ToggleGlyph enabled={scenario.overtimeEnabled} />
            {scenario.overtimeEnabled ? "Overtime enabled" : "Enable overtime"}
          </button>
        </div>

        {scenario.overtimeEnabled && (
          <div className={styles.options}>
            <TextField
              accentClass={accentClass}
              label="Overtime hours / week"
              onChange={(value) => onFieldChange("overtimeHoursPerWeek", value)}
              placeholder="0"
              value={scenario.overtimeHoursPerWeek}
            />
            <TextField
              accentClass={accentClass}
              label="Overtime multiplier"
              onChange={(value) => onFieldChange("overtimeMultiplier", value)}
              placeholder="1.5"
              value={scenario.overtimeMultiplier}
            />
          </div>
        )}
      </div>

      {derived.errors.length > 0 ? (
        <div className={styles.summaryPanel}>{derived.errors[0]}</div>
      ) : derived.breakdown ? (
        <div className={styles.rows}>
          <div className={shared.splitRow}>
            <p className={styles.label}>Breakdown</p>
            <p className={shared.caption}>
              Weighted hours/year:{" "}
              {formatEditableNumber(derived.breakdown.annualWeightedHours)}
            </p>
          </div>
          <ResultGrid breakdown={derived.breakdown} accentClass={accentClass} />
        </div>
      ) : null}
    </section>
  );
}

function MoneyInput({
  accentClass,
  active,
  label,
  onChange,
  sourceLabel,
  value,
}: {
  accentClass: "teal" | "blue";
  active: boolean;
  label: string;
  onChange: (value: string) => void;
  sourceLabel: string;
  value: string;
}) {
  return (
    <label
      className={`${styles.field} ${
        active
          ? accentClass === "blue"
            ? styles.blueActive
            : styles.tealActive
          : styles.neutral
      }`}
    >
      <div className={shared.toolbar}>
        <span className={styles.fieldName}>{label}</span>
        {sourceLabel === label && (
          <span
            className={`${styles.tag} ${
              accentClass === "blue" ? styles.blueTag : styles.tealTag
            }`}
          >
            driving output
          </span>
        )}
      </div>
      <div className={styles.inputGroup}>
        <span className={styles.currency}>$</span>
        <input
          type="text"
          inputMode="decimal"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="0"
          className={styles.amount}
        />
      </div>
    </label>
  );
}

function TextField({
  accentClass,
  label,
  onChange,
  placeholder,
  value,
}: {
  accentClass: "teal" | "blue";
  label: string;
  onChange: (value: string) => void;
  placeholder: string;
  value: string;
}) {
  return (
    <label className={shared.block}>
      <span className={shared.fieldLabel}>{label}</span>
      <input
        type="text"
        inputMode="decimal"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className={`${styles.input} ${
          accentClass === "blue" ? styles.blueInput : styles.tealInput
        }`}
      />
    </label>
  );
}

function ResultStat({
  label,
  value,
  accentClass,
}: {
  label: string;
  value: string;
  accentClass: "teal" | "blue";
}) {
  return (
    <div className={styles.metric}>
      <p className={styles.fieldName}>{label}</p>
      <p
        className={`${styles.value} ${
          accentClass === "blue" ? styles.blue : styles.teal
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function DeltaStat({ label, value }: { label: string; value: number }) {
  const isPositive = value > 0;
  const isNegative = value < 0;

  return (
    <div className={styles.metric}>
      <p className={styles.fieldName}>{label}</p>
      <p
        className={`${styles.value} ${
          isPositive
            ? shared.success
            : isNegative
              ? styles.negative
              : shared.primary
        }`}
      >
        {formatCurrency(value)}
      </p>
    </div>
  );
}

function ToggleGlyph({ enabled }: { enabled: boolean }) {
  return (
    <span
      className={`${styles.track} ${
        enabled ? shared.selected : shared.inactive
      }`}
    >
      <span
        className={`${styles.thumb} ${
          enabled ? styles.thumbOn : shared.thumbOff
        }`}
      />
    </span>
  );
}
