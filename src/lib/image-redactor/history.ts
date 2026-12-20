import type { Mask } from "./geometry";
export const initial = {
  past: [] as Mask[][],
  current: [] as Mask[],
  future: [] as Mask[][],
};
export function history(
  state: typeof initial,
  action: "undo" | "redo" | ((masks: Mask[]) => Mask[]),
) {
  const { past, current, future } = state;
  if (action === "undo")
    return past.length
      ? {
          past: past.slice(0, -1),
          current: past.at(-1)!,
          future: [current, ...future],
        }
      : state;
  if (action === "redo")
    return future.length
      ? {
          past: [...past, current],
          current: future[0],
          future: future.slice(1),
        }
      : state;
  return {
    past: [...past.slice(-79), current],
    current: action(current),
    future: [],
  };
}
