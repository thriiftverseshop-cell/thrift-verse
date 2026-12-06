import { isNetworkError } from "@/lib/fetch-with-retry";
import { supabase } from "@/lib/supabase";

/**
 * Posters (migration 070_posters.sql): an image with a tap link, shown in the
 * spots the admin ticks. `get_posters` returns live campaign posters first,
 * then active admin posters, already filtered by status and dates.
 */

/** The app reads the first two; the website reads the others. */
export type PosterSpot = "app_home" | "store_home" | "web_home" | "web_feed";

export type PosterLinkType =
  | "campaign"
  | "route"
  | "external_url"
  | "none"
  // Older ads, made before posters: the app still opens them.
  | "product"
  | "store"
  | "category"
  | "reel";

export type PosterLink = { type: Exclude<PosterLinkType, "none">; value: string } | { type: "none"; value: null };

export interface Poster {
  id: string;
  /** A campaign's poster, or an admin poster (only those count views and taps). */
  source: "campaign" | "ad";
  title: string;
  /** 3:1 for the app spots. */
  imageUrl: string;
  link: PosterLink;
  /** A campaign that hasn't opened yet — the card carries a "Coming soon" tag. */
  comingSoon: boolean;
}

export interface PosterRow {
  id: string;
  source: string;
  title: string | null;
  image_url: string | null;
  link_type: string | null;
  link_value: string | null;
  coming_soon: boolean | null;
}

const LINK_TYPES: readonly PosterLinkType[] = [
  "campaign",
  "route",
  "external_url",
  "none",
  "product",
  "store",
  "category",
  "reel",
];

/** Row → poster, or null when it can't be drawn (no image, unknown source). */
export function toPoster(row: PosterRow): Poster | null {
  if (!row.id || !row.image_url) return null;
  if (row.source !== "campaign" && row.source !== "ad") return null;

  const type = LINK_TYPES.includes(row.link_type as PosterLinkType) ? (row.link_type as PosterLinkType) : "none";
  const value = row.link_value?.trim() || null;

  return {
    id: row.id,
    source: row.source,
    title: row.title ?? "",
    imageUrl: row.image_url,
    link: type === "none" || !value ? { type: "none", value: null } : { type, value },
    comingSoon: !!row.coming_soon,
  };
}

/** Live posters for one spot, campaigns first. Never throws. */
export async function fetchPosters(spot: PosterSpot): Promise<Poster[]> {
  try {
    const { data, error } = await supabase.rpc("get_posters", { p_spot: spot });

    if (error) {
      // Posters not migrated yet — behave as "no posters".
      if (error.code === "PGRST202" || error.code === "PGRST205") return [];
      if (isNetworkError(error)) console.warn("⚠️  Posters not loaded — network unavailable.");
      else console.error("get_posters RPC failed:", error);
      return [];
    }

    return ((data ?? []) as PosterRow[]).map(toPoster).filter((poster): poster is Poster => poster !== null);
  } catch (error) {
    console.error("Unexpected error in fetchPosters:", error);
    return [];
  }
}

export type PosterTarget =
  | { kind: "route"; href: string }
  | { kind: "web"; url: string }
  | { kind: "explore"; category: string }
  | null;

const SLUG = /^[a-z0-9][a-z0-9-]{1,39}$/;

/**
 * Where a tap goes. A campaign opens its screen with `?src=<spot>:<id>`, so
 * the entry records which poster brought the entrant in. Category taps go
 * through Explore's own opener (it picks the tab or the pushed screen by
 * layout). Anything malformed resolves to null: the poster isn't tappable.
 */
export function posterTarget(poster: Poster, spot: PosterSpot): PosterTarget {
  const { type, value } = poster.link;
  if (type === "none") return null;

  switch (type) {
    case "campaign":
      return SLUG.test(value)
        ? { kind: "route", href: `/campaign/${value}?src=${encodeURIComponent(`${spot}:${poster.id}`)}` }
        : null;
    case "route":
      // Only in-app paths — never a scheme like "//evil.com".
      return value.startsWith("/") && !value.startsWith("//") ? { kind: "route", href: value } : null;
    case "external_url":
      return value.startsWith("https://") ? { kind: "web", url: value } : null;
    case "product":
      return { kind: "route", href: `/product/${encodeURIComponent(value)}` };
    case "store":
      return { kind: "route", href: `/store/${encodeURIComponent(value)}` };
    case "reel":
      return { kind: "route", href: `/reel/${encodeURIComponent(value)}` };
    case "category":
      return { kind: "explore", category: value };
  }
}
