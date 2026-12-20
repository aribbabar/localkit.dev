const maxAttempts = 6;

function retryAfterMs(value) {
  if (!value) return 0;
  if (/^\d+$/.test(value)) return Number(value) * 1000;
  const date = Date.parse(value);
  return Number.isNaN(date) ? 0 : date - Date.now();
}

export async function downloadWithRetry(url, save) {
  for (let attempt = 1; ; attempt++) {
    let response;
    try {
      response = await fetch(url);
      if (response.ok) {
        await save(response.body);
        return;
      }
      await response.body?.cancel();
      throw new Error(`${url} returned ${response.status}`);
    } catch (error) {
      const status = response?.status;
      if (
        attempt === maxAttempts ||
        (status >= 400 && status < 500 && status !== 408 && status !== 429)
      ) {
        throw error;
      }

      const delay = Math.max(
        2000 * 2 ** (attempt - 1),
        retryAfterMs(response?.headers.get("Retry-After")),
      );
      // Node converts overflowing timeouts to 1 ms. Never retry early.
      if (delay > 2_147_483_647) throw error;
      console.warn(
        `${error.message}. Retrying in ${delay / 1000}s (attempt ${attempt + 1}/${maxAttempts})`,
      );
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}
