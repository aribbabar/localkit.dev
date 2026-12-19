// ── Page range parser ──
// Accepts: "1-3, 5, 7-10" and returns 0-based indices

export function parsePageRange(input: string, totalPages: number): number[] {
  const indices = new Set<number>();
  const parts = input
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  for (const part of parts) {
    const rangeParts = part.split("-").map((s) => s.trim());

    if (rangeParts.length === 1) {
      const num = parseInt(rangeParts[0], 10);
      if (num >= 1 && num <= totalPages) {
        indices.add(num - 1);
      }
    } else if (rangeParts.length === 2) {
      const start = parseInt(rangeParts[0], 10);
      const end = parseInt(rangeParts[1], 10);
      if (start >= 1 && end >= start && end <= totalPages) {
        for (let i = start; i <= end; i++) {
          indices.add(i - 1);
        }
      }
    }
  }

  return Array.from(indices).sort((a, b) => a - b);
}

// Convert zero-based selection indices to the one-based range shown in the UI.
export function formatPageRange(selection: Set<number>): string {
  const pages = [...selection].sort((a, b) => a - b);
  const ranges: string[] = [];
  for (let i = 0; i < pages.length; i++) {
    const first = pages[i];
    while (pages[i + 1] === pages[i] + 1) i++;
    ranges.push(
      first === pages[i] ? String(first + 1) : `${first + 1}-${pages[i] + 1}`,
    );
  }
  return ranges.join(", ");
}

// ── Split mode helpers ──

export function splitEveryNPages(totalPages: number, n: number): number[][] {
  const ranges: number[][] = [];
  for (let i = 0; i < totalPages; i += n) {
    const range: number[] = [];
    for (let j = i; j < Math.min(i + n, totalPages); j++) {
      range.push(j);
    }
    ranges.push(range);
  }
  return ranges;
}
