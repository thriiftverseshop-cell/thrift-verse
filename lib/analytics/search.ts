import { Events, track } from "./events";
import { normalizeSearchTerm } from "./params";

/**
 * Search events with the details the weekly search report needs. Results
 * screens call reportSearchResults once their first page has loaded, so the
 * result count is real:
 * - search_performed (Clarity: "search") — term, scope, result count;
 * - search_no_results — the same, when nothing matched;
 * - search_refined — when it replaces a search made shortly before.
 * Terms are normalized (lower case, trimmed) and emails / phone numbers are
 * redacted (normalizeSearchTerm).
 */

/** Where a search ran: the Explore tab it was on, or a store's own search. */
export type SearchScope = "all" | "products" | "stores" | "reels" | "store";

// A new term within this long of the previous one is the user refining it.
export const REFINE_WINDOW_MS = 2 * 60 * 1000;

// The same term reported again within this long is a re-render or a hop
// between result tabs (All → Products), not a new search. Filters and tabs
// have their own events, so they don't make a search new either.
export const REPEAT_WINDOW_MS = 10 * 60 * 1000;

let lastSearch: { term: string; at: number } | null = null;
const reported = new Map<string, number>();

export type SearchResults = {
  query: string;
  scope: SearchScope;
  resultCount: number;
  /** The category or department narrowing the search, if any. */
  category?: string | null;
};

/**
 * Once per term (within REPEAT_WINDOW_MS) in Explore, and separately in a
 * store's own search. False when it was already reported.
 */
export function reportSearchResults(results: SearchResults, now = Date.now()): boolean {
  const term = normalizeSearchTerm(results.query);
  if (!term) return false;
  const key = `${term}|${results.scope === "store" ? "store" : "explore"}`;
  const at = reported.get(key);
  if (at !== undefined && now - at < REPEAT_WINDOW_MS) return false;
  reported.delete(key);
  reported.set(key, now);
  if (reported.size > 200) reported.delete(reported.keys().next().value as string);

  const base = {
    search_term: term,
    search_scope: results.scope,
    result_count: results.resultCount,
    category: results.category ?? undefined,
  };
  track(Events.SEARCH, base);
  if (results.resultCount === 0) track(Events.SEARCH_NO_RESULTS, base);

  if (lastSearch && lastSearch.term !== term && now - lastSearch.at <= REFINE_WINDOW_MS) {
    track(Events.SEARCH_REFINED, {
      previous_search_term: lastSearch.term,
      search_term: term,
      search_scope: results.scope,
      result_count: results.resultCount,
    });
  }
  if (!lastSearch || lastSearch.term !== term) lastSearch = { term, at: now };
  return true;
}

/** A tap on a search result. `position` counts from 1, top-left first. */
export function reportSearchResultSelected(selection: {
  query: string;
  scope: SearchScope;
  resultType: "product" | "store" | "reel";
  itemId: string;
  position: number;
  category?: string | null;
}) {
  const term = normalizeSearchTerm(selection.query);
  if (!term) return;
  track(Events.SEARCH_RESULT_SELECTED, {
    search_term: term,
    search_scope: selection.scope,
    result_type: selection.resultType,
    item_id: selection.itemId,
    result_position: selection.position,
    category: selection.category ?? undefined,
  });
}

/** Test hook: forget earlier searches. */
export function resetSearchHistoryForTests() {
  lastSearch = null;
  reported.clear();
}
