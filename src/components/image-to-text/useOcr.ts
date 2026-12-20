import { useToolError } from "../../hooks/useToolError";
import { useState, useRef, useEffect } from "react";
import {
  inputs,
  startOcr,
  type Language,
  type Layout,
  type Input,
} from "../../lib/ocr";
import { prepare } from "../../lib/ocr-preprocessing";

export function useOcr() {
  const [items, setItems] = useState<Input[]>([]);
  const [index, select] = useState(0);
  const [language, setLanguage] = useState<Language>("eng");
  const [layout, setLayout] = useState<Layout>("AUTO");
  const [status, setStatus] = useState("");
  const { errorNotice, reportError: report } = useToolError();
  const [processing, setProcessing] = useState<number>();
  const active = useRef<AbortController | null>(null);
  function cancel() {
    active.current?.abort();
    active.current = null;
    setStatus("");
    setProcessing(undefined);
  }
  useEffect(() => () => active.current?.abort(), []);
  function update(at: number, change: Partial<Input>) {
    setItems((list) =>
      list.map((item, i) => (i === at ? { ...item, ...change } : item)),
    );
  }
  async function add(files: File[]) {
    if (active.current || !files.length) return;
    const task = (active.current = new AbortController());
    setStatus("Opening files…");
    report("");
    const added: Input[] = [];
    const failed: string[] = [];
    for (const file of files) {
      try {
        added.push(...(await inputs(file)));
      } catch {
        failed.push(file.name);
      }
      if (task.signal.aborted) return;
    }
    if (failed.length)
      report(
        "Could not open " +
          failed.join(", ") +
          ". Choose a supported image or an unlocked PDF.",
      );
    cancel();
    if (added.length) {
      setItems([...items, ...added]);
      select(items.length);
      await processQueue(
        added.map((item, i) => ({ item, i: items.length + i })),
      );
    }
  }
  function run(all: boolean) {
    if (active.current) return;
    report("");
    return processQueue(
      items
        .map((item, i) => ({ item, i }))
        .filter(({ item, i }) => (all ? !item.result : i === index)),
    );
  }
  async function processQueue(queue: { item: Input; i: number }[]) {
    if (!queue.length) return;
    setProcessing(queue[0].i);
    const task = (active.current = new AbortController());
    const { signal } = task;
    setStatus("Starting OCR…");
    let current = 1;
    try {
      const read = await startOcr(
        language,
        layout,
        (message) =>
          setStatus(
            queue.length > 1
              ? current + " / " + queue.length + " · " + message
              : message,
          ),
        signal,
      );
      for (const [position, { item, i }] of queue.entries()) {
        current = position + 1;
        signal.throwIfAborted();
        setProcessing(i);
        setStatus("Preparing " + item.name + "…");
        let canvas;
        try {
          canvas = await prepare(item.file, item.page, item.settings);
        } catch {
          if (!signal.aborted)
            update(i, {
              error:
                "Could not read this image. Try a smaller image or a different format.",
            });
          continue;
        }
        try {
          signal.throwIfAborted();
          const result = await read(canvas);
          if (!signal.aborted)
            update(i, {
              result,
              changed: false,
              edited: undefined,
              error: undefined,
            });
        } finally {
          canvas.width = canvas.height = 0;
        }
      }
    } catch {
      if (!signal.aborted)
        report(
          "OCR failed. Check your connection for the language download, then try again.",
        );
    } finally {
      if (active.current === task) cancel();
    }
  }
  function remove() {
    setItems(items.filter((_, i) => i !== index));
    select(Math.max(0, Math.min(index, items.length - 2)));
    report("");
  }
  return {
    items,
    index,
    select,
    language,
    setLanguage,
    layout,
    setLayout,
    status,
    processing,
    errorNotice,
    report,
    add,
    run,
    update,
    cancel,
    remove,
    clear() {
      setItems([]);
      select(0);
      report("");
    },
  };
}
