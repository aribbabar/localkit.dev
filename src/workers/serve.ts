import { expose, transfer, releaseProxy } from "comlink";

// All exported binary results own their buffers. Transfer ownership instead
// of copying another batch of image or PDF data into the UI thread.
export function serve(api: Record<string, (...args: never[]) => unknown>) {
  expose(
    Object.fromEntries(
      Object.entries(api).map(([key, fn]) => [
        key,
        async (...args: never[]) => {
          try {
            const result = await fn(...args);
            if (!result || typeof result !== "object") return result;
            const files = Array.isArray(result) ? result : [result];
            const buffers = files.flatMap((file) =>
              file?.buffer instanceof ArrayBuffer ? [file.buffer] : [],
            );
            return buffers.length ? transfer(result, buffers) : result;
          } finally {
            for (const arg of args)
              if (typeof arg === "function")
                (arg as { [releaseProxy]: () => void })[releaseProxy]();
          }
        },
      ]),
    ),
  );
}
