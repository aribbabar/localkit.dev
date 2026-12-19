export const MIN_LENGTH = 4;
export const MAX_LENGTH = 128;
export const characters = {
  uppercase: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  lowercase: "abcdefghijklmnopqrstuvwxyz",
  numbers: "0123456789",
  symbols: "!@#$%^&*()_+-=[]{}|;:,.<>?",
};
export const types = Object.keys(characters) as (keyof typeof characters)[];
export const defaults = {
  length: 16,
  uppercase: true,
  lowercase: true,
  numbers: true,
  symbols: false,
  excludeSimilar: false,
  hidden: false,
};
export type Options = typeof defaults;

function groupsFor(options: Options) {
  const groups = types
    .filter((key) => options[key])
    .map((key) =>
      options.excludeSimilar
        ? characters[key].replace(/[Il1O0o|]/g, "")
        : characters[key],
    );
  if (
    !groups.length ||
    !Number.isInteger(options.length) ||
    options.length < MIN_LENGTH ||
    options.length > MAX_LENGTH
  )
    throw new Error("Invalid password settings");
  return groups;
}

export function generatePassword(options: Options) {
  const groups = groupsFor(options);
  const pool = groups.join("");
  // Discard the incomplete range so each character has the same number of byte values.
  const limit = 256 - (256 % pool.length);
  const bytes = new Uint8Array(128);
  let candidate = "";
  while (true) {
    crypto.getRandomValues(bytes);
    for (const byte of bytes) {
      if (byte >= limit) continue;
      candidate += pool[byte % pool.length];
      if (candidate.length !== options.length) continue;
      // Retry the whole candidate to avoid favoring particular positions or groups.
      const chars = Array.from(candidate);
      if (groups.every((group) => chars.some((char) => group.includes(char))))
        return candidate;
      candidate = "";
    }
  }
}

export function evaluateStrength(options: Options) {
  const groups = groupsFor(options);
  // Inclusion-exclusion counts only strings containing all required groups.
  function count(size: number, index: number): number {
    if (index === groups.length) return size ** options.length;
    return (
      count(size, index + 1) - count(size - groups[index].length, index + 1)
    );
  }
  const bits = Math.log2(count(groups.join("").length, 0));
  if (bits < 36) return "Weak";
  if (bits < 60) return "Medium";
  if (bits < 80) return "Strong";
  return "Very strong";
}
