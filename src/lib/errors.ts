export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}
export function isAbortError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    error.name === "AbortError"
  );
}
