export function isComposing(event: KeyboardEvent) {
  // Safari can end composition before dispatching the confirming Enter.
  return event.isComposing || (event.key === "Enter" && event.keyCode === 229);
}
