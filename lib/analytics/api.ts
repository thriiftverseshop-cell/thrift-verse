import { Events, track } from "./events";

/**
 * api_failed for Supabase requests: the endpoint group and the HTTP status
 * (or "network" when there was no response). It only watches: the response
 * or error is passed on untouched.
 *
 * The endpoint is reduced to its group — "rest:orders", "rpc:create_order",
 * "functions:get-upload-url", "auth:token", "storage" — and the query string
 * is never read, because filters there can hold an email or a phone number.
 */

/** The endpoint group for a Supabase URL, or "other". */
export function endpointCategory(url: string): string {
  const path = url.split("?")[0].split("#")[0];
  const match = path.match(/\/(rest|functions|auth|storage)\/v1\/([^/]*)(?:\/([^/]*))?/);
  if (!match) return "other";
  const [, service, first, second] = match;
  if (service === "rest") return first === "rpc" && second ? `rpc:${second}` : `rest:${first || "root"}`;
  if (service === "storage") return "storage";
  return `${service}:${first || "root"}`;
}

/**
 * Statuses that are part of normal flows rather than failures: 406 is
 * PostgREST's "no row" for .single(), and 416 is a page past the end.
 */
const EXPECTED = new Set([406, 416]);

function urlOf(input: Parameters<typeof fetch>[0]): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return (input as Request).url ?? "";
}

/** Wraps a fetch so failed requests are tracked. */
export function withApiFailureTracking(fetchImpl: typeof fetch): typeof fetch {
  return async (input, init) => {
    const started = Date.now();
    try {
      const response = await fetchImpl(input, init);
      if (response.status >= 400 && !EXPECTED.has(response.status)) {
        report(input, init, String(response.status), response.status, started);
      }
      return response;
    } catch (error) {
      // An aborted request was cancelled on purpose (a screen closed), not a failure.
      if ((error as { name?: string })?.name !== "AbortError") report(input, init, "network", undefined, started);
      throw error;
    }
  };
}

// Writing analytics itself must not report its own failures: offline, each
// retry would queue another event about the last one.
const ANALYTICS_ENDPOINT = "rest:analytics_events";

function report(
  input: Parameters<typeof fetch>[0],
  init: Parameters<typeof fetch>[1],
  errorCode: string,
  status: number | undefined,
  started: number,
) {
  try {
    const endpoint = endpointCategory(urlOf(input));
    if (endpoint === ANALYTICS_ENDPOINT) return;
    track(Events.API_FAILED, {
      endpoint,
      method: (init?.method ?? "GET").toUpperCase(),
      status_code: status,
      error_code: errorCode,
      error_category: status === undefined ? "network" : status >= 500 ? "server" : "client",
      duration_ms: Date.now() - started,
    });
  } catch {
    // Analytics only.
  }
}
