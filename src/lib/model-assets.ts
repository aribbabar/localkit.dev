import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url";

// Only split binaries have a tiny JSON manifest at the original URL.
export async function fetchAsset(input: string | URL, init?: RequestInit) {
  // Transformers caches the assembled model. Avoid also filling the HTTP cache with its parts.
  if (String(input).endsWith(".onnx")) init = { ...init, cache: "no-store" };
  const response = await fetch(input, init);
  if (
    !response.ok ||
    !/\.(wasm|onnx)$/.test(String(input)) ||
    !import.meta.env.PROD
  )
    return response;
  const length = Number(response.headers.get("content-length"));
  if (length > 256) return response;
  // Some hosts omit content-length on compressed responses.
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength > 256) return new Response(bytes);
  const { parts, size } = JSON.parse(new TextDecoder().decode(bytes));
  let part = 0;
  return new Response(
    new ReadableStream({
      async pull(controller) {
        const chunk = await fetch(input + "." + part, init);
        if (!chunk.ok) throw Error("Missing model asset");
        controller.enqueue(new Uint8Array(await chunk.arrayBuffer()));
        if (++part === parts) controller.close();
      },
    }),
    {
      headers: {
        "Content-Length": String(size),
        "Content-Type": "application/octet-stream",
      },
    },
  );
}

export async function configureRuntime(
  env: typeof import("@huggingface/transformers").env,
) {
  const wasm = env.backends.onnx?.wasm;
  if (!wasm) return;
  wasm.wasmPaths = undefined;
  if (import.meta.env.PROD)
    wasm.wasmBinary = await (await fetchAsset(wasmUrl)).arrayBuffer();
}
