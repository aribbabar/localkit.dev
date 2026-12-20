export function saved(key: "recent" | "pins"): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem("localkit." + key) ?? "[]");
    return Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}
export function save(key: "recent" | "pins", ids: string[]) {
  try {
    localStorage.setItem("localkit." + key, JSON.stringify(ids));
    return true;
  } catch {
    return false;
  }
}
