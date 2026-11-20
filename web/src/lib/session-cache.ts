/**
 * Client-side memory for data that should load once per visit, not once per
 * mount. Leaving a page and coming back remounts its components; without this
 * every return refetched reels and categories, and the feed rebuilt around the
 * late arrivals.
 *
 * `peekCached` is meant for initial state, so a remount renders what it had
 * straight away. On the first page load it is always empty, which keeps the
 * hydrating render identical to the server HTML.
 *
 * Entries go stale after the TTL and the next caller fetches again. A failed
 * fetch is dropped rather than cached, so the next mount retries.
 */

const TTL_MS = 10 * 60 * 1000;

interface Entry {
  promise: Promise<unknown>;
  value?: unknown;
  resolved: boolean;
  at: number;
}

const entries = new Map<string, Entry>();

function fresh(entry: Entry | undefined): entry is Entry {
  return entry !== undefined && Date.now() - entry.at < TTL_MS;
}

/** The value fetched earlier this visit, if any. */
export function peekCached<T>(key: string): T | undefined {
  const entry = entries.get(key);
  return fresh(entry) && entry.resolved ? (entry.value as T) : undefined;
}

/** One shared request per key; later callers get the same promise. */
export function loadCached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const existing = entries.get(key);
  if (fresh(existing)) return existing.promise as Promise<T>;

  const entry: Entry = { promise: Promise.resolve(), resolved: false, at: Date.now() };
  entry.promise = load().then(
    (value) => {
      entry.value = value;
      entry.resolved = true;
      return value;
    },
    (error) => {
      if (entries.get(key) === entry) entries.delete(key);
      throw error;
    }
  );
  entries.set(key, entry);
  return entry.promise as Promise<T>;
}
