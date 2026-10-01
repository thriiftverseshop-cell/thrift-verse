/**
 * Network hiccups on phones — iOS's "The network connection was lost" when
 * the app comes back from the background on a socket the OS already closed,
 * a Wi-Fi ↔ mobile switch — fail a request that would succeed a moment later.
 *
 * `fetchWithRetry` retries those failures for reads only (GET/HEAD). A write
 * that dropped mid-flight may already have reached the server, so retrying
 * it could apply it twice (a duplicate order); those still fail as before.
 */

const RETRYABLE_METHODS = new Set(["GET", "HEAD"]);
const RETRY_DELAYS_MS = [300, 1000];

const NETWORK_ERROR =
  /network connection was lost|network request failed|fetch failed|internet connection appears to be offline|timed out|could not connect|connection reset|socket hang up/i;

/** True for "couldn't reach the server" failures, as opposed to HTTP or database errors. */
export function isNetworkError(error: unknown): boolean {
  if (!error) return false;
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" && "message" in error
        ? String((error as { message: unknown }).message)
        : String(error);
  return NETWORK_ERROR.test(message);
}

function methodOf(input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]): string {
  if (init?.method) return init.method.toUpperCase();
  if (typeof Request !== "undefined" && input instanceof Request) return input.method.toUpperCase();
  return "GET";
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function fetchWithRetry(
  input: Parameters<typeof fetch>[0],
  init?: Parameters<typeof fetch>[1],
): Promise<Response> {
  const retryable = RETRYABLE_METHODS.has(methodOf(input, init));

  for (let attempt = 0; ; attempt++) {
    try {
      return await fetch(input, init);
    } catch (error) {
      const canRetry = retryable && attempt < RETRY_DELAYS_MS.length && isNetworkError(error) && !init?.signal?.aborted;
      if (!canRetry) throw error;
      await wait(RETRY_DELAYS_MS[attempt]);
    }
  }
}
