import { wrap, proxy } from "comlink";

function cancellation() {
  if (Promise.withResolvers) return Promise.withResolvers<never>();
  // Older WebKit versions lack Promise.withResolvers.
  let reject!: (error: Error) => void;
  const promise = new Promise<never>((_, fail) => {
    reject = fail;
  });
  return { promise, reject };
}

// One lazy instance per engine. Aborting terminates synchronous WASM too.
// Reject every outstanding call on failure so retry can create a fresh worker.
export function createEngine<Api extends object>(start: () => Worker) {
  let instance: Worker | undefined;
  let remote: Api;
  const pending = new Set<(error: Error) => void>();
  function stop(reason: Error) {
    instance?.terminate();
    instance = undefined;
    for (const reject of pending) reject(reason);
    pending.clear();
  }
  function cancel() {
    stop(new DOMException("Processing cancelled", "AbortError"));
  }
  function method<K extends keyof Api>(key: K) {
    type Fn = Extract<Api[K], (...args: never[]) => unknown>;
    return async (
      ...args: Parameters<Fn>
    ): Promise<Awaited<ReturnType<Fn>>> => {
      if (!instance) {
        instance = start();
        instance.onerror = () =>
          stop(
            new Error("Could not load the processing engine. Please retry."),
          );
        instance.onmessageerror = () =>
          stop(new Error("Could not read the processing result."));
        remote = wrap<Api>(instance) as Api;
      }
      // The public signatures describe local callbacks. Comlink proxies them
      // across the thread boundary, and wraps every remote result in a promise.
      const fn = remote[key] as (
        ...args: unknown[]
      ) => Promise<Awaited<ReturnType<Fn>>>;
      const { promise: aborted, reject: rejectJob } = cancellation();
      pending.add(rejectJob);
      try {
        const values = args.map((arg) =>
          typeof arg === "function"
            ? proxy((...values: unknown[]) => {
                if (pending.has(rejectJob))
                  (arg as (...args: unknown[]) => void)(...values);
              })
            : arg,
        );
        return await Promise.race([fn(...values), aborted]);
      } finally {
        pending.delete(rejectJob);
      }
    };
  }
  return { method, cancel };
}
