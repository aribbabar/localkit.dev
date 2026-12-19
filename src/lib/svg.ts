export function inspectSvg(code: string) {
  try {
    const doc = new DOMParser().parseFromString(code, "image/svg+xml");
    if (doc.querySelector("parsererror"))
      return { error: "Invalid SVG markup" } as const;
    const root = doc.documentElement;
    if (root.localName !== "svg")
      return { error: "Expected an SVG document." } as const;
    return { root, error: null } as const;
  } catch {
    return { error: "Failed to parse SVG" } as const;
  }
}

export function hasAnimation(code: string): boolean {
  return (
    /(<animate|<animateTransform|<animateMotion|<set\s)/i.test(code) ||
    /@keyframes|animation:|animation-name:/i.test(code)
  );
}
