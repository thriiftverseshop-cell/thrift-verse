import { asProductCategory } from "@/constants/categories";
import { isNetworkError } from "@/lib/fetch-with-retry";
import { supabase } from "@/lib/supabase";

/**
 * Admin-managed ads (migration 050_ads.sql). The admin panel writes them; the
 * app only reads live ones through `get_live_ads`, which already filters by
 * status, schedule and audience.
 */

export type AdPlacement = "home_hero" | "explore_top";
export type AdKind = "offer" | "sponsored" | "announcement";

export type AdDestination =
  | {
      type: "product" | "store" | "category" | "reel" | "route" | "external_url" | "campaign";
      value: string;
    }
  | { type: "none"; value: null };

export interface AdCreative {
  url: string;
  width: number;
  height: number;
}

interface LiveAdBase {
  id: string;
  kind: AdKind;
  /** Sponsored ads always carry the "Sponsored" tag. */
  sponsored: boolean;
  /** A campaign banner shown before the campaign opens (migration 056). */
  comingSoon: boolean;
  destination: AdDestination;
}

/** Copy the app draws with PromoTicket. */
export interface TicketAd extends LiveAdBase {
  style: "ticket";
  label: string;
  eyebrow: string | null;
  headline: string;
  highlight: string | null;
  ctaLabel: string;
  caption: string | null;
}

/** Artwork cropped by the admin panel to this placement's exact size. */
export interface ImageAd extends LiveAdBase {
  style: "image";
  creative: AdCreative;
  altText: string;
}

export type LiveAd = TicketAd | ImageAd;

interface LiveAdRow {
  id: string;
  kind: AdKind;
  style: "ticket" | "image";
  label: string | null;
  eyebrow: string | null;
  headline: string | null;
  highlight: string | null;
  cta_label: string | null;
  caption: string | null;
  creative: AdCreative | null;
  alt_text: string | null;
  destination_type: AdDestination["type"];
  destination_value: string | null;
  /** Absent before migration 056. */
  coming_soon?: boolean | null;
}

/**
 * Row → typed ad, or null when the row can't be drawn (an image ad without a
 * crop for this placement, a ticket without copy). The database CHECKs make
 * these impossible, so null only guards against a hand-edited row.
 */
function toLiveAd(row: LiveAdRow): LiveAd | null {
  const base: LiveAdBase = {
    id: row.id,
    kind: row.kind,
    sponsored: row.kind === "sponsored",
    comingSoon: !!row.coming_soon,
    destination:
      row.destination_type === "none" || !row.destination_value
        ? { type: "none", value: null }
        : { type: row.destination_type, value: row.destination_value },
  };

  if (row.style === "image") {
    if (!row.creative?.url) return null;
    return { ...base, style: "image", creative: row.creative, altText: row.alt_text ?? "" };
  }

  if (!row.label || !row.headline || !row.cta_label) return null;
  return {
    ...base,
    style: "ticket",
    label: row.label,
    eyebrow: row.eyebrow,
    headline: row.headline,
    highlight: row.highlight,
    ctaLabel: row.cta_label,
    caption: row.caption,
  };
}

/** Live ads for one placement, highest priority first. Never throws. */
export async function fetchLiveAds(placement: AdPlacement, isGuest: boolean): Promise<LiveAd[]> {
  try {
    const { data, error } = await supabase.rpc("get_live_ads", {
      p_placement: placement,
      p_is_guest: isGuest,
    });

    if (error) {
      // Ads not migrated yet — behave as "no ads" so Home keeps its built-in
      // slides on an older database.
      if (error.code === "PGRST202" || error.code === "PGRST205") return [];
      if (isNetworkError(error)) console.warn("⚠️  Ads not loaded — network unavailable.");
      else console.error("get_live_ads RPC failed:", error);
      return [];
    }

    return ((data ?? []) as LiveAdRow[]).map(toLiveAd).filter((ad): ad is LiveAd => ad !== null);
  } catch (error) {
    console.error("Unexpected error in fetchLiveAds:", error);
    return [];
  }
}

export type AdTarget =
  | { kind: "route"; href: string }
  | { kind: "web"; url: string }
  | { kind: "explore"; category: string }
  | null;

/**
 * Where a tap goes. Category taps go through Explore's own opener (it picks
 * the tab or the pushed screen by layout), so they're returned separately.
 * Anything malformed resolves to null: the ad simply isn't tappable.
 */
export function adTarget(destination: AdDestination): AdTarget {
  const { type, value } = destination;
  if (type === "none") return null;

  switch (type) {
    case "product":
      return { kind: "route", href: `/product/${encodeURIComponent(value)}` };
    case "store":
      return { kind: "route", href: `/store/${encodeURIComponent(value)}` };
    case "reel":
      return { kind: "route", href: `/reel/${encodeURIComponent(value)}` };
    case "category": {
      const category = asProductCategory(value);
      return category ? { kind: "explore", category } : null;
    }
    case "route":
      // Only in-app paths — never a scheme like "//evil.com".
      return value.startsWith("/") && !value.startsWith("//") ? { kind: "route", href: value } : null;
    case "external_url":
      return value.startsWith("https://") ? { kind: "web", url: value } : null;
    case "campaign":
      // The campaign's slug (migration 054); same shape the database enforces.
      return /^[a-z0-9][a-z0-9-]{1,39}$/.test(value) ? { kind: "route", href: `/campaign/${value}` } : null;
  }
}
