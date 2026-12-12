import { DEFAULT_FILTERS, type ExploreFilters } from "@/lib/explore-filters";
import { Events, track } from "./events";

/**
 * Explore filter events. The Filters sheet commits several groups at once,
 * so each group that changed gets its own event, which is what makes "most
 * selected sizes / conditions / price ranges" reportable:
 * - filter_applied — a group set to a new value (filter_name + filter_value);
 * - filter_cleared — a group taken back to "any" ("all" when every group was);
 * - sort_selected  — the sort order changed.
 */

export type FilterChange =
  | { kind: "applied"; name: string; value: string }
  | { kind: "cleared"; name: string }
  | { kind: "sort"; value: string };

type Group = { name: string; value: (f: ExploreFilters) => string | null };

// Each group as one comparable value; null means "any". Lists are sorted so
// picking S then M equals picking M then S.
const GROUPS: Group[] = [
  { name: "department", value: (f) => f.department },
  { name: "size_first", value: (f) => (f.sizeFirst ? "on" : null) },
  { name: "size", value: (f) => (f.sizes.length ? [...f.sizes].sort().join(",") : null) },
  { name: "condition", value: (f) => (f.conditions.length ? [...f.conditions].sort().join(",") : null) },
  {
    name: "price_range",
    value: (f) =>
      f.minPrice === null && f.maxPrice === null ? null : `${f.minPrice ?? 0}-${f.maxPrice ?? "max"}`,
  },
  { name: "district", value: (f) => f.district },
];

/** What changed between the applied filters and the new ones. Pure. */
export function filterChanges(before: ExploreFilters, after: ExploreFilters): FilterChange[] {
  const changes: FilterChange[] = [];
  for (const group of GROUPS) {
    const was = group.value(before);
    const now = group.value(after);
    if (was === now) continue;
    changes.push(now === null ? { kind: "cleared", name: group.name } : { kind: "applied", name: group.name, value: now });
  }
  if (before.sort !== after.sort) changes.push({ kind: "sort", value: after.sort });

  // Everything back to the defaults from something else: one "all" event.
  const cleared = changes.filter((c) => c.kind === "cleared");
  const allDefault = GROUPS.every((g) => g.value(after) === g.value(DEFAULT_FILTERS));
  if (allDefault && cleared.length > 1) {
    return [{ kind: "cleared", name: "all" }, ...changes.filter((c) => c.kind !== "cleared")];
  }
  return changes;
}

/** Tracks each change. `resultsBefore` / `resultsAfter` are the product counts. */
export function trackFilterChanges(input: {
  before: ExploreFilters;
  after: ExploreFilters;
  resultsBefore: number | null;
  resultsAfter: number | null;
  category?: string | null;
  screen: string;
}) {
  const shared = {
    category: input.category ?? input.after.department ?? undefined,
    screen: input.screen,
  };
  for (const change of filterChanges(input.before, input.after)) {
    if (change.kind === "sort") {
      track(Events.SORT_SELECTED, { ...shared, sort_option: change.value });
    } else if (change.kind === "cleared") {
      track(Events.FILTER_CLEARED, {
        ...shared,
        filter_name: change.name,
        results_before: input.resultsBefore ?? undefined,
        results_after: input.resultsAfter ?? undefined,
      });
    } else {
      track(Events.FILTER_APPLIED, {
        ...shared,
        filter_name: change.name,
        filter_value: change.value,
        results_before: input.resultsBefore ?? undefined,
        results_after: input.resultsAfter ?? undefined,
      });
      if (change.name === "district") track(Events.DISTRICT_SELECTED);
    }
  }
}
