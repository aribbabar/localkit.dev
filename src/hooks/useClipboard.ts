import { useCallback, useEffect, useRef, useState } from "react";

export function useClipboard() {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const revision = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const cancel = useCallback(() => {
    revision.current++;
    window.clearTimeout(timer.current);
  }, []);
  useEffect(() => cancel, [cancel]);
  const reset = useCallback(() => {
    cancel();
    setStatus("idle");
  }, [cancel]);
  async function copy(text: string) {
    reset();
    const id = revision.current;
    try {
      await navigator.clipboard.writeText(text);
      if (id !== revision.current) return;
      setStatus("copied");
      timer.current = window.setTimeout(() => setStatus("idle"), 1500);
      return true;
    } catch {
      if (id !== revision.current) return;
      setStatus("failed");
      return false;
    }
  }
  return { copy, status, reset };
}
