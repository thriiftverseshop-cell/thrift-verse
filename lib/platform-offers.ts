/**
 * Thriftverse offers — discounts Thriftverse pays for (migration 072).
 *
 * Pure math, no imports, no React. The website keeps an identical copy at
 * web/src/lib/platform-offers.ts — change both together. Both mirror the SQL
 * in 072_platform_offers.sql (_platform_offer_unit_discount and friends), and
 * the server always re-prices: everything here is a display hint.
 *
 * Rules:
 *  - percent (1–90) or fixed Rs, per item unit; percent may be capped by
 *    max_discount per unit. Rounded to whole rupees (half up). An item never
 *    drops below Rs 1.
 *  - targets: all categories, a whole category, or one sub-category.
 *  - only_existing_prices: the product qualifies only if its price was last
 *    set before the offer started (stops "raise the price, then discount it").
 *  - one offer per order: the single automatic offer with the biggest total
 *    discount; min_order is measured on the full item subtotal.
 */

export type PlatformOfferDiscountType = "percent" | "fixed";

/** One row of get_live_platform_offers() — live AUTOMATIC offers only. */
export interface LivePlatformOffer {
  id: string;
  name: string;
  discount_type: PlatformOfferDiscountType;
  value: number;
  max_discount: number | null;
  min_order: number | null;
  all_categories: boolean;
  /** Whole categories this offer covers. */
  category_ids: string[];
  /** Single sub-categories this offer covers. */
  subcategory_ids: string[];
  only_existing_prices: boolean;
  /** starts_at, or created_at when the offer has no start date (ISO). */
  effective_start: string;
  ends_at: string | null;
  campaign_id: string | null;
}

/** The product fields the math needs (all selectable from `products`). */
export interface OfferProduct {
  id?: string;
  price: number;
  category_id?: string | null;
  subcategory_id?: string | null;
  /** products.price_changed_at (ISO). Missing = treated as "not known", so a guarded offer skips it. */
  price_changed_at?: string | null;
}

export interface OfferItem {
  product: OfferProduct;
  quantity: number;
}

function num(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function time(value: string | null | undefined): number | null {
  if (!value) return null;
  const t = Date.parse(value);
  return Number.isFinite(t) ? t : null;
}

/** Round half up to whole rupees (same as Postgres round() on a positive numeric). */
export function roundRupees(value: number): number {
  return Math.floor(value + 0.5 + 1e-9);
}

/**
 * Rs off ONE unit at this price, before any targeting: percent × price
 * (capped by max_discount) or the fixed amount, rounded, and never leaving
 * the item below Rs 1.
 */
export function unitDiscountForPrice(
  price: number,
  offer: Pick<LivePlatformOffer, "discount_type" | "value" | "max_discount">,
): number {
  const p = num(price);
  const value = num(offer.value);
  if (p <= 1 || value <= 0) return 0;

  let raw = offer.discount_type === "percent" ? (p * value) / 100 : value;
  if (offer.discount_type === "percent" && offer.max_discount != null && num(offer.max_discount) > 0) {
    raw = Math.min(raw, num(offer.max_discount));
  }
  const rounded = roundRupees(raw);
  // Never below Rs 1, and the discount stays a whole number of rupees.
  const ceiling = Math.floor(p - 1);
  return Math.max(0, Math.min(rounded, ceiling));
}

/** Does the offer's category / sub-category list cover this product? */
export function offerTargetsProduct(product: OfferProduct, offer: LivePlatformOffer): boolean {
  if (offer.all_categories) return true;
  if (product.category_id && offer.category_ids.includes(product.category_id)) return true;
  if (product.subcategory_id && offer.subcategory_ids.includes(product.subcategory_id)) return true;
  return false;
}

/** The price-gaming guard: price last set before the offer started. */
export function priceQualifies(product: OfferProduct, offer: LivePlatformOffer): boolean {
  if (!offer.only_existing_prices) return true;
  const changed = time(product.price_changed_at);
  const start = time(offer.effective_start);
  if (changed == null || start == null) return false;
  return changed < start;
}

/** Inside the offer's dates at `now`. */
export function offerInWindow(offer: LivePlatformOffer, now: Date = new Date()): boolean {
  const t = now.getTime();
  const start = time(offer.effective_start);
  const end = time(offer.ends_at);
  if (start != null && t < start) return false;
  if (end != null && t >= end) return false;
  return true;
}

/** Rs off one unit of this product under this offer (0 = doesn't apply). */
export function productUnitDiscount(product: OfferProduct, offer: LivePlatformOffer, now: Date = new Date()): number {
  if (!offerInWindow(offer, now)) return 0;
  if (!offerTargetsProduct(product, offer)) return 0;
  if (!priceQualifies(product, offer)) return 0;
  return unitDiscountForPrice(num(product.price), offer);
}

export interface OfferPrice {
  /** What one unit costs with the offer. */
  price: number;
  /** Rs off one unit. */
  discount: number;
}

/** The product's price under one offer. */
export function offerPrice(product: OfferProduct, offer: LivePlatformOffer, now: Date = new Date()): OfferPrice {
  const discount = productUnitDiscount(product, offer, now);
  return { price: num(product.price) - discount, discount };
}

export interface BestAutoOffer {
  offer: LivePlatformOffer;
  /** Rs off one unit. */
  discount: number;
  /** Sale price of one unit. */
  salePrice: number;
  /** The list price, for the strike-through. */
  listPrice: number;
}

/**
 * The sale price to SHOW on a product card / page: the live automatic offer
 * with the biggest discount on this one product. min_order is ignored here
 * (it depends on the whole order) — minOrderText says so.
 * Tie → the offer that started first, then by id (same as the server).
 */
export function bestAutoOffer(
  product: OfferProduct,
  liveOffers: readonly LivePlatformOffer[] | null | undefined,
  now: Date = new Date(),
): BestAutoOffer | null {
  if (!liveOffers || liveOffers.length === 0) return null;
  let best: BestAutoOffer | null = null;
  for (const offer of liveOffers) {
    const discount = productUnitDiscount(product, offer, now);
    if (discount <= 0) continue;
    if (!best || discount > best.discount || (discount === best.discount && compareOffers(offer, best.offer) < 0)) {
      const listPrice = num(product.price);
      best = { offer, discount, salePrice: listPrice - discount, listPrice };
    }
  }
  return best;
}

/** Earlier start first, then id — the server's tie-break. */
function compareOffers(a: LivePlatformOffer, b: LivePlatformOffer): number {
  const ta = time(a.effective_start) ?? 0;
  const tb = time(b.effective_start) ?? 0;
  if (ta !== tb) return ta - tb;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export interface OfferLine {
  product_id: string | undefined;
  quantity: number;
  unit_discount: number;
  line_discount: number;
}

export interface OrderOfferQuote {
  offer: LivePlatformOffer;
  /** Full item subtotal (before any discount). */
  subtotal: number;
  totalDiscount: number;
  lines: OfferLine[];
}

/** One offer applied to a whole order, or null when it gives nothing / misses min_order. */
export function quoteOfferForOrder(
  items: readonly OfferItem[],
  offer: LivePlatformOffer,
  now: Date = new Date(),
): OrderOfferQuote | null {
  const subtotal = items.reduce((sum, i) => sum + num(i.product.price) * Math.max(0, num(i.quantity)), 0);
  if (offer.min_order != null && num(offer.min_order) > 0 && subtotal < num(offer.min_order)) return null;
  const lines: OfferLine[] = items.map((i) => {
    const quantity = Math.max(0, num(i.quantity));
    const unit = productUnitDiscount(i.product, offer, now);
    return { product_id: i.product.id, quantity, unit_discount: unit, line_discount: unit * quantity };
  });
  const totalDiscount = lines.reduce((sum, l) => sum + l.line_discount, 0);
  if (totalDiscount <= 0) return null;
  return { offer, subtotal, totalDiscount, lines };
}

/** The single automatic offer giving this order the biggest total discount. */
export function bestAutoOfferForOrder(
  items: readonly OfferItem[],
  liveOffers: readonly LivePlatformOffer[] | null | undefined,
  now: Date = new Date(),
): OrderOfferQuote | null {
  let best: OrderOfferQuote | null = null;
  for (const offer of liveOffers ?? []) {
    const quote = quoteOfferForOrder(items, offer, now);
    if (!quote) continue;
    if (
      !best ||
      quote.totalDiscount > best.totalDiscount ||
      (quote.totalDiscount === best.totalDiscount && compareOffers(offer, best.offer) < 0)
    ) {
      best = quote;
    }
  }
  return best;
}

/**
 * One discount per order: a typed code (seller code, Thriftverse code or
 * promo code) replaces the automatic offer only when it gives MORE. A tie
 * keeps the automatic offer.
 */
export function codeBeatsAuto(codeDiscount: number, autoDiscount: number): boolean {
  return num(codeDiscount) > num(autoDiscount);
}

/** "15% off" / "Rs 200 off". */
export function offerBadgeText(offer: Pick<LivePlatformOffer, "discount_type" | "value">): string {
  const value = num(offer.value);
  if (offer.discount_type === "percent") return `${value}% off`;
  return `Rs ${value.toLocaleString("en-IN")} off`;
}

/** "On orders of Rs 1,000 or more" or null. */
export function minOrderText(offer: Pick<LivePlatformOffer, "min_order">): string | null {
  const min = num(offer.min_order);
  return min > 0 ? `On orders of Rs ${min.toLocaleString("en-IN")} or more` : null;
}
