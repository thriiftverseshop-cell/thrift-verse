import { isNetworkError } from "@/lib/fetch-with-retry";
import type { LivePlatformOffer, PlatformOfferDiscountType } from "@/lib/platform-offers";
import { supabase } from "@/lib/supabase";

/**
 * Thriftverse offers (migration 072) over the network. The math lives in
 * lib/platform-offers.ts; this only reads. Every call fails soft: until 072
 * is applied the RPCs don't exist and the app behaves as "no offers". The
 * order RPCs re-price on submit, so all of this is a preview.
 */

/** One item of an order, as the offer RPCs take it. */
export interface PlatformOfferItemInput {
  product_id: string;
  quantity: number;
}

const num = (value: unknown): number => {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
};
const numOrNull = (value: unknown): number | null => (value == null ? null : num(value));

const notMigrated = (error: { code?: string }) => error.code === "PGRST202" || error.code === "PGRST205";

function logSoft(where: string, error: { code?: string; message?: string }) {
  // Not migrated yet (072) — the same as "no offers", nothing to report.
  if (notMigrated(error)) return;
  if (isNetworkError(error)) console.warn(`⚠️  ${where}: network unavailable.`);
  else console.error(`${where} failed:`, error);
}

function toLiveOffer(row: any): LivePlatformOffer {
  return {
    id: row.id,
    name: row.name ?? "",
    discount_type: row.discount_type as PlatformOfferDiscountType,
    value: num(row.value),
    max_discount: numOrNull(row.max_discount),
    min_order: numOrNull(row.min_order),
    all_categories: !!row.all_categories,
    category_ids: (row.category_ids ?? []) as string[],
    subcategory_ids: (row.subcategory_ids ?? []) as string[],
    only_existing_prices: row.only_existing_prices !== false,
    effective_start: row.effective_start,
    ends_at: row.ends_at ?? null,
    campaign_id: row.campaign_id ?? null,
  };
}

/**
 * Live automatic offers — [] when there are none or 072 isn't applied yet,
 * null when the read failed (worth retrying).
 */
export async function fetchLivePlatformOffers(): Promise<LivePlatformOffer[] | null> {
  try {
    const { data, error } = await supabase.rpc("get_live_platform_offers");
    if (error) {
      logSoft("get_live_platform_offers", error);
      return notMigrated(error) ? [] : null;
    }
    return Array.isArray(data) ? data.map(toLiveOffer) : [];
  } catch (error) {
    console.error("Unexpected error in fetchLivePlatformOffers:", error);
    return null;
  }
}

/** One row of quote_platform_offer. */
export interface PlatformOfferQuote {
  offerId: string;
  name: string;
  mode: "auto" | "code";
  discountType: PlatformOfferDiscountType;
  value: number;
  itemsSubtotal: number;
  totalDiscount: number;
}

/**
 * The server's best automatic offer for these items (or the given code's
 * offer). `ok: false` means the quote couldn't be read — the caller can fall
 * back to the cached live offers.
 */
export async function quotePlatformOffer(params: {
  items: PlatformOfferItemInput[];
  code?: string | null;
  buyerEmail?: string | null;
}): Promise<{ ok: true; quote: PlatformOfferQuote | null } | { ok: false }> {
  try {
    const { data, error } = await supabase.rpc("quote_platform_offer", {
      p_items: params.items,
      ...(params.code ? { p_code: params.code } : {}),
      ...(params.buyerEmail ? { p_buyer_email: params.buyerEmail } : {}),
    });
    if (error) {
      logSoft("quote_platform_offer", error);
      return { ok: false };
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (!row || num(row.total_discount) <= 0) return { ok: true, quote: null };
    return {
      ok: true,
      quote: {
        offerId: row.offer_id,
        name: row.offer_name ?? "",
        mode: row.mode === "code" ? "code" : "auto",
        discountType: row.discount_type as PlatformOfferDiscountType,
        value: num(row.value),
        itemsSubtotal: num(row.items_subtotal),
        totalDiscount: num(row.total_discount),
      },
    };
  } catch (error) {
    console.error("Unexpected error in quotePlatformOffer:", error);
    return { ok: false };
  }
}

export type PlatformCodeReason = "NOT_FOUND" | "NOT_LIVE" | "USED_UP" | "ALREADY_USED" | "MIN_ORDER" | "NOT_ELIGIBLE";

export interface PlatformCodeResult {
  valid: boolean;
  reason: PlatformCodeReason | null;
  offerId: string | null;
  name: string;
  discountType: PlatformOfferDiscountType | null;
  value: number;
  minOrder: number | null;
  itemsSubtotal: number;
  totalDiscount: number;
}

/** A Thriftverse code offer for these items, or null when it can't be checked (not migrated, offline). */
export async function validatePlatformOfferCode(params: {
  code: string;
  items: PlatformOfferItemInput[];
  buyerEmail?: string | null;
}): Promise<PlatformCodeResult | null> {
  try {
    const { data, error } = await supabase.rpc("validate_platform_offer_code", {
      p_code: params.code,
      p_items: params.items,
      ...(params.buyerEmail ? { p_buyer_email: params.buyerEmail } : {}),
    });
    if (error) {
      logSoft("validate_platform_offer_code", error);
      return null;
    }
    const row = (Array.isArray(data) ? data[0] : data) as any;
    if (!row) return null;
    return {
      valid: !!row.valid,
      reason: (row.reason ?? null) as PlatformCodeReason | null,
      offerId: row.offer_id ?? null,
      name: row.name ?? "",
      discountType: (row.discount_type ?? null) as PlatformOfferDiscountType | null,
      value: num(row.value),
      minOrder: numOrNull(row.min_order),
      itemsSubtotal: num(row.items_subtotal),
      totalDiscount: num(row.total_discount),
    };
  } catch (error) {
    console.error("Unexpected error in validatePlatformOfferCode:", error);
    return null;
  }
}

/** Why a Thriftverse code didn't apply, in plain words. */
export function platformCodeError(result: Pick<PlatformCodeResult, "reason" | "minOrder">): string {
  switch (result.reason) {
    case "MIN_ORDER":
      return result.minOrder
        ? `This code needs an order of Rs ${result.minOrder.toLocaleString("en-IN")} or more.`
        : "Your order is too small for this code.";
    case "NOT_ELIGIBLE":
      return "This code doesn't cover this item.";
    case "ALREADY_USED":
      return "You've already used this code.";
    case "USED_UP":
      return "This code has been used up.";
    case "NOT_LIVE":
      return "This code isn't active right now.";
    default:
      return "Invalid or expired offer code.";
  }
}
