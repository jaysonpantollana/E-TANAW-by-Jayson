// Each feed follows its own server cache lifetime, including during a DA backfill.
export function marketFeed(
  path: string,
  receive: (data: unknown, headers: Headers) => void,
  unavailable: () => void,
  interval = 3600,
) {
  let pending = false;
  let nextCheck = 0;
  return async function refresh(force = false) {
    if (pending || (!force && Date.now() < nextCheck)) return;
    pending = true;
    let retry = 60;
    try {
      const response = await fetch(path, {
        signal: AbortSignal.timeout(30000),
        cache: "no-store",
      });
      retry = Number(response.headers.get("Retry-After")) || retry;
      if (!response.ok) throw new Error("Market feed unavailable");
      receive(await response.json(), response.headers);
      nextCheck = Date.now() + (Number(response.headers.get("X-Refresh-After")) || interval) * 1000;
    } catch {
      unavailable();
      nextCheck = Date.now() + retry * 1000;
    } finally {
      pending = false;
    }
  };
}
