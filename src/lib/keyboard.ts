const compositionEnds = new WeakMap<EventTarget, number>();

export function onCompositionEnd(event: {
  target: EventTarget;
  timeStamp: number;
}) {
  compositionEnds.set(event.target, event.timeStamp);
}

export function isComposing(event: KeyboardEvent) {
  if (!event.target) return event.isComposing;
  // Safari can dispatch compositionend just before the confirming Enter.
  // Only guard the next key on the same field within one short frame.
  const end = compositionEnds.get(event.target);
  compositionEnds.delete(event.target);
  return (
    event.isComposing ||
    (event.key === "Enter" &&
      end !== undefined &&
      event.timeStamp >= end &&
      event.timeStamp - end < 20)
  );
}
