import { afterEach, expect, it, vi } from "vitest";
import {
  characters,
  defaults,
  evaluateStrength,
  generatePassword,
  types,
} from "../src/components/password-generator/password";
import {
  loadPreferences,
  savePreferences,
  storageKey,
} from "../src/components/password-generator/preferences";

afterEach(() => {
  vi.unstubAllGlobals();
});

it("honors every combination of character types at both length limits", () => {
  for (let mask = 1; mask < 16; mask++) {
    for (const length of [4, 128]) {
      for (const excludeSimilar of [false, true]) {
        const options = { ...defaults, length, excludeSimilar };
        types.forEach(
          (key, index) => (options[key] = Boolean(mask & (1 << index))),
        );
        const password = generatePassword(options);
        expect(password).toHaveLength(length);
        for (const type of types)
          expect([...password].some((c) => characters[type].includes(c))).toBe(
            options[type],
          );
        if (excludeSimilar) expect(password).not.toMatch(/[Il1O0o|]/);
      }
    }
  }
});

it("skips out-of-range bytes and retries incomplete candidates", () => {
  const getRandomValues = vi.fn((bytes: Uint8Array) => {
    if (getRandomValues.mock.calls.length > 1)
      throw new Error("Unexpected retry");
    bytes.set([255, 0, 0, 0, 0, 0, 26, 52, 62]);
    return bytes;
  });
  vi.stubGlobal("crypto", { getRandomValues });
  expect(generatePassword({ ...defaults, symbols: true, length: 4 })).toBe(
    "Aa0!",
  );
});
it("does not fall back to another generator if Web Crypto fails", () => {
  vi.stubGlobal("crypto", {
    getRandomValues() {
      throw new Error("Unavailable");
    },
  });
  expect(() => generatePassword(defaults)).toThrow("Unavailable");
  expect(() => generatePassword({ ...defaults, length: 3 })).toThrow();
  expect(() =>
    generatePassword({
      ...defaults,
      uppercase: false,
      lowercase: false,
      numbers: false,
    }),
  ).toThrow();
});
it("accounts for exclusions and the configured length in the estimate", () => {
  const digits = {
    ...defaults,
    uppercase: false,
    lowercase: false,
    length: 11,
  };
  expect(evaluateStrength(digits)).toBe("Medium");
  expect(evaluateStrength({ ...digits, excludeSimilar: true })).toBe("Weak");
  expect(evaluateStrength(defaults)).toBe("Very strong");
  expect(evaluateStrength({ ...defaults, length: 128, symbols: true })).toBe(
    "Very strong",
  );
});
it("persists only recognized preferences and restores safe values from bad input", () => {
  const storage = {
    getItem: vi.fn(() =>
      JSON.stringify({
        ...defaults,
        length: 900,
        uppercase: false,
        lowercase: false,
        numbers: false,
      }),
    ),
    setItem: vi.fn(),
  };
  vi.stubGlobal("localStorage", storage);
  const extra = { ...defaults, password: "discard", history: ["discard"] };
  savePreferences(extra);
  expect(storage.setItem).toHaveBeenCalledWith(
    storageKey,
    JSON.stringify(defaults),
  );
  expect(loadPreferences()).toMatchObject({ length: 128, lowercase: true });
  storage.getItem.mockReturnValue("{");
  expect(loadPreferences()).toEqual(defaults);
});
