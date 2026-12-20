import { useState, useEffect, useEffectEvent } from "react";

// Keep the server and first client render identical. Gate persistence until
// React has committed the restored values, including under StrictMode.
export function useRestorePreferences<T>(
  load: () => T,
  restore: (value: T) => void,
) {
  const [ready, setReady] = useState(false);
  const apply = useEffectEvent(restore);
  useEffect(() => {
    try {
      apply(load());
    } catch {
      /* Storage access may be blocked. */
    }
    setReady(true);
  }, [load]);
  return ready;
}

// Only persist committed values after the initial read from storage.
export function useSavedPreferences<T>(
  load: () => T,
  restore: (value: T) => void,
  value: T,
  save: (value: T) => void,
) {
  const ready = useRestorePreferences(load, restore);
  useEffect(() => {
    if (ready) save(value);
  }, [ready, save, value]);
  return ready;
}
