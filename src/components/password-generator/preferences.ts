import { getLocalStorage } from "../../lib/storage";
import {
  defaults,
  types,
  MIN_LENGTH,
  MAX_LENGTH,
  type Options,
} from "./password";

export const storageKey = "localkit:password-generator";

function preferences(value: unknown): Options {
  const result = { ...defaults };
  if (!value || typeof value !== "object") return result;
  const input = value as Partial<Options>;
  for (const key of [...types, "excludeSimilar", "hidden"] as const) {
    if (typeof input[key] === "boolean") result[key] = input[key];
  }
  if (typeof input.length === "number" && Number.isInteger(input.length))
    result.length = Math.min(MAX_LENGTH, Math.max(MIN_LENGTH, input.length));
  if (!types.some((key) => result[key])) result.lowercase = true;
  return result;
}

export function loadPreferences() {
  try {
    return preferences(
      JSON.parse(getLocalStorage()?.getItem(storageKey) ?? "null"),
    );
  } catch {
    return { ...defaults };
  }
}

export function savePreferences(options: Options) {
  try {
    getLocalStorage()?.setItem(
      storageKey,
      JSON.stringify(preferences(options)),
    );
  } catch {
    /* Storage may be blocked. */
  }
}
