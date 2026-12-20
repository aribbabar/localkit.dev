import {
  derivePayBreakdown,
  normalizeNumericInput,
  type PayBreakdown,
  type PayInputMode,
} from "../../lib/pay";
import type { PayCalculatorScenarioPreferences } from "./preferences";
export interface ScenarioDerivedState {
  breakdown: PayBreakdown | null;
  errors: string[];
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

export function deriveScenarioState(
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

export function syncScenario(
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
