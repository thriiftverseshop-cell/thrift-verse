/**
 * The campaign page as an EVENT (migration 073): poster, name, summary,
 * countdown, the mechanics switched on inside it (offers, free delivery, coin
 * boost) and — only when it has one — the giveaway.
 *
 * Pure: types, the get_campaign_page row mapping and the copy. No React, no
 * Supabase (that is lib/campaign-page-api.ts). The website keeps the same
 * copy rules in web/src/lib/campaign-page.ts — change both together.
 */

export type CampaignPageStatus = "draft" | "coming_soon" | "live" | "ended";

export interface CampaignPageOffer {
  id: string;
  name: string;
  mode: "auto" | "code";
  /** Only for a code offer. */
  code: string | null;
  discountType: "percent" | "fixed";
  value: number;
  maxDiscount: number | null;
  minOrder: number | null;
  allCategories: boolean;
  categoryIds: string[];
  subcategoryIds: string[];
  endsAt: string | null;
}

export interface CampaignPageFreeDelivery {
  minOrderAmount: number | null;
  deliveryMethods: string[];
  /** It applies right now (the campaign is live and the free delivery is on). */
  active: boolean;
}

export interface CampaignPage {
  id: string;
  slug: string;
  name: string;
  summary: string | null;
  tagline: string | null;
  posterWideUrl: string | null;
  posterTileUrl: string | null;
  startsAt: string;
  endsAt: string;
  status: CampaignPageStatus;
  isLive: boolean;
  comingSoon: boolean;
  ended: boolean;
  hasGiveaway: boolean;
  coinBoostMultiplier: number | null;
  /** Linked offers live right now (empty unless the campaign is live). */
  offers: CampaignPageOffer[];
  freeDelivery: CampaignPageFreeDelivery | null;
}

/** get_campaign_page(p_slug) as it comes back. */
export interface CampaignPageRow {
  campaign: {
    id: string;
    slug: string;
    name: string;
    summary: string | null;
    tagline: string | null;
    poster_wide_url: string | null;
    poster_tile_url: string | null;
    starts_at: string;
    ends_at: string;
    status: CampaignPageStatus;
    is_live: boolean;
    coming_soon: boolean;
    ended: boolean;
    has_giveaway: boolean;
    coin_boost_multiplier: number | string | null;
  };
  offers: {
    id: string;
    name: string;
    mode: "auto" | "code";
    code: string | null;
    discount_type: "percent" | "fixed";
    value: number | string;
    max_discount: number | string | null;
    min_order?: number | string | null;
    all_categories: boolean;
    category_ids: string[] | null;
    subcategory_ids: string[] | null;
    ends_at: string | null;
  }[] | null;
  free_delivery: {
    min_order_amount: number | string | null;
    delivery_methods: string[] | null;
    active: boolean;
  } | null;
}

const numOrNull = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

export function toCampaignPage(row: CampaignPageRow): CampaignPage {
  const c = row.campaign;
  const boost = numOrNull(c.coin_boost_multiplier);
  return {
    id: c.id,
    slug: c.slug,
    name: c.name,
    summary: c.summary?.trim() || null,
    tagline: c.tagline?.trim() || null,
    posterWideUrl: c.poster_wide_url || null,
    posterTileUrl: c.poster_tile_url || null,
    startsAt: c.starts_at,
    endsAt: c.ends_at,
    status: c.status,
    isLive: !!c.is_live,
    comingSoon: !!c.coming_soon,
    ended: !!c.ended,
    hasGiveaway: !!c.has_giveaway,
    coinBoostMultiplier: boost !== null && boost > 1 ? boost : null,
    offers: (row.offers ?? []).map((o) => ({
      id: o.id,
      name: o.name,
      mode: o.mode === "code" ? "code" : "auto",
      code: o.mode === "code" ? (o.code ?? null) : null,
      discountType: o.discount_type === "fixed" ? "fixed" : "percent",
      value: Number(o.value) || 0,
      maxDiscount: numOrNull(o.max_discount),
      minOrder: numOrNull(o.min_order),
      allCategories: !!o.all_categories,
      categoryIds: o.category_ids ?? [],
      subcategoryIds: o.subcategory_ids ?? [],
      endsAt: o.ends_at,
    })),
    freeDelivery: row.free_delivery
      ? {
          minOrderAmount: numOrNull(row.free_delivery.min_order_amount),
          deliveryMethods: row.free_delivery.delivery_methods ?? [],
          active: !!row.free_delivery.active,
        }
      : null,
  };
}

// ─── Copy ───────────────────────────────────────────────────────────────────

/** "Rs 1,500". */
export const formatRupees = (amount: number) => `Rs ${Math.round(amount).toLocaleString("en-IN")}`;

/** "2×", "1.5×". */
export const formatMultiplier = (value: number) => `${Number(value.toFixed(2))}×`;

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function untilText(ms: number): string {
  if (ms >= 2 * DAY) return `${Math.floor(ms / DAY)} days`;
  if (ms >= DAY) return "1 day";
  if (ms >= 2 * HOUR) return `${Math.floor(ms / HOUR)} hours`;
  if (ms >= HOUR) return "1 hour";
  return `${Math.max(1, Math.ceil(ms / MINUTE))} min`;
}

/**
 * The countdown chip: "Ends in 3 days", "Starts in 5 hours", "Starting soon"
 * (coming soon past its planned date) or "Ended". Takes `now` so it stays
 * testable.
 */
export function campaignCountdownText(
  page: Pick<CampaignPage, "startsAt" | "endsAt" | "isLive" | "comingSoon" | "ended">,
  now: number = Date.now(),
): string {
  const end = Date.parse(page.endsAt);
  if (page.ended || now >= end) return "Ended";
  if (page.isLive) return `Ends in ${untilText(end - now)}`;
  const start = Date.parse(page.startsAt);
  return now < start ? `Starts in ${untilText(start - now)}` : "Starting soon";
}

/** Category and sub-category names by id, for "Jackets & Shoes". */
export interface CategoryNames {
  categories: Record<string, string>;
  subcategories: Record<string, string>;
}

/** "Jackets", "Jackets & Shoes", "Jackets, Shoes & Bags", or null when unknown. */
export function targetsText(offer: CampaignPageOffer, names: CategoryNames): string | null {
  if (offer.allCategories) return "everything";
  const labels = [
    ...offer.subcategoryIds.map((id) => names.subcategories[id]),
    ...offer.categoryIds.map((id) => names.categories[id]),
  ].filter((label): label is string => !!label);
  const unique = [...new Set(labels)];
  if (unique.length === 0) return null;
  if (unique.length === 1) return unique[0];
  return `${unique.slice(0, -1).join(", ")} & ${unique[unique.length - 1]}`;
}

/** "20% off" / "Rs 200 off". */
export function offerAmountText(offer: Pick<CampaignPageOffer, "discountType" | "value">): string {
  return offer.discountType === "percent" ? `${offer.value}% off` : `${formatRupees(offer.value)} off`;
}

export type MechanicKind = "offer" | "free_delivery" | "coin_boost";

/** One card under the countdown: what this campaign gives you. */
export interface MechanicCard {
  key: string;
  kind: MechanicKind;
  title: string;
  /** Short lines under the title (min order, code, cap…). */
  lines: string[];
}

/**
 * The mechanics cards, in a fixed order: offers, free delivery, coins.
 *  - offer:         "20% off Jackets & Shoes" + "Use code WINTER20" / "Up to Rs 500 off an item" / "On orders of Rs 1,000 or more"
 *  - free delivery: "Free delivery over Rs 1,500" or "Free delivery on every order" (+ "Home delivery only")
 *  - coin boost:    "2× coins on orders"
 * Offers only come while the campaign is live. Free delivery and the coin
 * boost are shown before it opens too (with "Starts with the campaign"), so a
 * coming-soon page can say what's planned; never once it has ended.
 */
export function mechanicCards(page: CampaignPage, names: CategoryNames): MechanicCard[] {
  if (page.ended) return [];
  const cards: MechanicCard[] = [];
  const upcoming = !page.isLive;

  for (const offer of page.offers) {
    const target = targetsText(offer, names);
    const lines: string[] = [];
    if (offer.mode === "code" && offer.code) lines.push(`Use code ${offer.code} at checkout`);
    if (offer.discountType === "percent" && offer.maxDiscount) lines.push(`Up to ${formatRupees(offer.maxDiscount)} off an item`);
    if (offer.minOrder) lines.push(`On orders of ${formatRupees(offer.minOrder)} or more`);
    cards.push({
      key: `offer:${offer.id}`,
      kind: "offer",
      title: target ? `${offerAmountText(offer)} ${target}` : offerAmountText(offer),
      lines,
    });
  }

  if (page.freeDelivery && (page.freeDelivery.active || upcoming)) {
    const min = page.freeDelivery.minOrderAmount;
    const methods = page.freeDelivery.deliveryMethods;
    const lines: string[] = [];
    if (methods.length === 1) lines.push(methods[0] === "home" ? "Home delivery only" : "Branch pickup only");
    if (upcoming) lines.push("Starts with the campaign");
    cards.push({
      key: "free_delivery",
      kind: "free_delivery",
      title: min ? `Free delivery over ${formatRupees(min)}` : "Free delivery on every order",
      lines,
    });
  }

  if (page.coinBoostMultiplier) {
    cards.push({
      key: "coin_boost",
      kind: "coin_boost",
      title: `${formatMultiplier(page.coinBoostMultiplier)} coins on orders`,
      lines: [upcoming ? "Starts with the campaign" : "Extra ThriftCoin cashback when your order arrives"],
    });
  }

  return cards;
}

/** The giveaway (entry form, code, rejection…) shows only for a giveaway campaign. */
export const showsGiveaway = (page: Pick<CampaignPage, "hasGiveaway"> | null | undefined) => !!page?.hasGiveaway;

/** Which products the "Products on offer" grid shows, or null for none. */
export interface OfferProductFilter {
  /** An offer covers every category: show the newest listings. */
  all: boolean;
  categoryIds: string[];
  subcategoryIds: string[];
}

export function offerProductFilter(offers: readonly CampaignPageOffer[]): OfferProductFilter | null {
  if (offers.length === 0) return null;
  if (offers.some((o) => o.allCategories)) return { all: true, categoryIds: [], subcategoryIds: [] };
  const categoryIds = [...new Set(offers.flatMap((o) => o.categoryIds))];
  const subcategoryIds = [...new Set(offers.flatMap((o) => o.subcategoryIds))];
  if (categoryIds.length === 0 && subcategoryIds.length === 0) return null;
  return { all: false, categoryIds, subcategoryIds };
}

/**
 * The page for a server too old to know get_campaign_page (073 not applied):
 * the giveaway alone, as before.
 */
export function giveawayOnlyPage(campaign: {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  startsAt: string;
  endsAt: string;
  status: CampaignPageStatus;
  isOpen: boolean;
}, now: number = Date.now()): CampaignPage {
  const ended = campaign.status === "ended" || now >= Date.parse(campaign.endsAt);
  return {
    id: campaign.id,
    slug: campaign.slug,
    name: campaign.name,
    summary: null,
    tagline: campaign.tagline,
    posterWideUrl: null,
    posterTileUrl: null,
    startsAt: campaign.startsAt,
    endsAt: campaign.endsAt,
    status: campaign.status,
    isLive: campaign.isOpen,
    comingSoon: !ended && !campaign.isOpen,
    ended,
    hasGiveaway: true,
    coinBoostMultiplier: null,
    offers: [],
    freeDelivery: null,
  };
}
