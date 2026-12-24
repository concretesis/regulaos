import { setTimeout as sleep } from "node:timers/promises";
import { HttpError, type Fetcher } from "./types.ts";

interface FetcherOptions {
  userAgent: string;
  /** Pause before every request, to be polite with public servers. */
  delayMs?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

/** GETs text, retrying once on network errors and 5xx answers. */
export function createFetcher({
  userAgent,
  delayMs = 500,
  timeoutMs = 60_000,
  fetchImpl = fetch,
}: FetcherOptions): Fetcher {
  return async (url) => {
    let lastError: unknown;
    for (let tryNumber = 1; tryNumber <= 2; tryNumber++) {
      if (delayMs > 0) await sleep(delayMs * tryNumber);
      try {
        const response = await fetchImpl(url, {
          headers: { "user-agent": userAgent },
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (response.ok) return await response.text();
        lastError = new HttpError(response.status);
        if (response.status < 500) break;
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError;
  };
}
