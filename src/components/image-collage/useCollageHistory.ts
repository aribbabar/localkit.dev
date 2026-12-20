import { useState, useCallback } from "react";
import type { CollageLayout } from "../../lib/image-collage";
import { cloneLayout } from "./CollageDividers";
export function useCollageHistory(
  layout: CollageLayout | null,
  setLayout: (layout: CollageLayout) => void,
) {
  const [history, setHistory] = useState<CollageLayout[]>([]);
  const [future, setFuture] = useState<CollageLayout[]>([]);
  const canUndo = history.length > 0;
  const canRedo = future.length > 0;
  const pushHistory = useCallback((previousLayout: CollageLayout) => {
    setHistory((prev) => [...prev.slice(-24), cloneLayout(previousLayout)]);
    setFuture([]);
  }, []);

  function undo() {
    if (!layout || !history.length) return;
    const previous = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setFuture((prev) => [...prev, cloneLayout(layout)]);
    setLayout(cloneLayout(previous));
  }

  function redo() {
    if (!layout || !future.length) return;
    const next = future[future.length - 1];
    setFuture((prev) => prev.slice(0, -1));
    setHistory((prev) => [...prev, cloneLayout(layout)]);
    setLayout(cloneLayout(next));
  }

  const clearHistory = useCallback(() => {
    setHistory([]);
    setFuture([]);
  }, []);
  return { canUndo, canRedo, pushHistory, undo, redo, clearHistory };
}
