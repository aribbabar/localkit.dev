import { useEffect, useState, useMemo } from "react";
import { convertFile, cancel } from "../../workers/trace";
import { optimizeSvgAsset, cancel as cancelCleanup } from "../../workers/svg";
import {
  describeSvg,
  PREVIEW_SIZE,
  type TraceOptions,
} from "../../lib/image-to-svg";

type Trace = Awaited<ReturnType<typeof convertFile>>;
function asset(trace: Trace, svg = trace.svg) {
  return {
    name: trace.name,
    width: trace.width,
    height: trace.height,
    blob: new Blob([svg], { type: "image/svg+xml" }),
    ...describeSvg(svg),
  };
}
type Asset = ReturnType<typeof asset>;
type Entry = { result?: Asset; error?: string; draft?: Asset };
const cleanupLimit = 1024 * 1024;
async function finish(trace: Trace) {
  const original = asset(trace);
  if (original.blob.size > cleanupLimit) return original;
  const timeout = setTimeout(cancelCleanup, 1500);
  try {
    const clean = await optimizeSvgAsset(trace.name, trace.svg);
    return clean.blob.size < original.blob.size
      ? asset(trace, clean.svgString)
      : original;
  } catch {
    return original;
  } finally {
    clearTimeout(timeout);
  }
}

export function useTracing(
  files: File[],
  selected: File | undefined,
  settings: TraceOptions,
  ready: boolean,
) {
  // A settings change immediately invalidates every download, including the ZIP.
  const cache = useMemo(() => new WeakMap<File, Entry>(), [settings]);
  const [, refresh] = useState(0);
  const [paused, setPaused] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!ready || !selected || paused) return;
    let stale = false;
    let active = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    function publish(file: File, entry: Entry) {
      if (stale) return;
      cache.set(file, entry);
      refresh((n) => n + 1);
    }
    async function run() {
      for (const file of [
        selected!,
        ...files.filter((item) => item !== selected),
      ]) {
        if (stale) break;
        const entry = cache.get(file);
        if (entry?.result || entry?.error) continue;
        active = true;
        let expired = false;
        timeout = setTimeout(() => {
          expired = true;
          cancel();
        }, 30000);
        try {
          if (file === selected && !entry?.draft) {
            const draft = await convertFile(file, settings, PREVIEW_SIZE);
            if (stale) return;
            if (Math.max(draft.width, draft.height) < PREVIEW_SIZE) {
              publish(file, { result: await finish(draft) });
              continue;
            }
            publish(file, { draft: asset(draft) });
          }
          const full = await convertFile(file, settings);
          if (stale) return;
          publish(file, { result: await finish(full) });
        } catch {
          publish(file, {
            error: expired
              ? "Tracing timed out. Try less detail."
              : "Could not trace this image.",
          });
        } finally {
          clearTimeout(timeout);
          active = false;
        }
      }
    }
    const timer = setTimeout(run, 180);
    return () => {
      stale = true;
      clearTimeout(timer);
      clearTimeout(timeout);
      if (active) {
        cancel();
        cancelCleanup();
      }
    };
  }, [cache, files, selected, settings, paused, ready, retry]);
  const entries = files.map((file) => cache.get(file));
  const pending = entries.some((entry) => !entry?.result && !entry?.error);
  return {
    entries,
    pending,
    paused,
    setPaused,
    retryFile(file: File) {
      cache.delete(file);
      setPaused(false);
      setRetry((n) => n + 1);
    },
  };
}
