import type { AutoOfferPreview } from "@/lib/checkout-totals";
import { bestAutoOffer, bestAutoOfferForOrder, offerBadgeText, type LivePlatformOffer, type OfferProduct } from "@/lib/platform-offers";
import { fetchLivePlatformOffers, quotePlatformOffer, type PlatformOfferQuote } from "@/lib/platform-offers-api";
import { useEffect, useState } from "react";

/**
 * Live Thriftverse offers (automatic ones), for sale prices on cards, the
 * product page and checkout.
 *
 * Same sharing as useFreeDeliveryCampaign: this is called per PRODUCT CARD,
 * so one request is cached at module scope for five minutes and every card
 * awaits it. The cached list is also the first state, so cards that mount
 * later show the sale price straight away. No offers (or 072 not applied
 * yet) is an empty list; a failed read keeps the last list (empty at first)
 * and is retried on the next mount.
 *
 * Display only: the order RPCs re-price every order on the server.
 */

const CACHE_TTL_MS = 5 * 60 * 1000;
const NO_OFFERS: LivePlatformOffer[] = [];

let inflight: Promise<LivePlatformOffer[]> | null = null;
let cachedValue: LivePlatformOffer[] = NO_OFFERS;
let cachedAt = 0;

function loadOffers(): Promise<LivePlatformOffer[]> {
  const now = Date.now();
  if (inflight && now - cachedAt < CACHE_TTL_MS) return inflight;
  cachedAt = now;

  const pending = fetchLivePlatformOffers().then((offers) => {
    // A failed read shows no sale prices and lets the next mount ask again.
    if (!offers) {
      inflight = null;
      return cachedValue;
    }
    cachedValue = offers;
    return offers;
  });
  inflight = pending;
  return pending;
}

export function usePlatformOffers(): LivePlatformOffer[] {
  const [offers, setOffers] = useState<LivePlatformOffer[]>(cachedValue);

  useEffect(() => {
    let active = true;
    loadOffers().then((result) => {
      if (active) setOffers(result);
    });
    return () => {
      active = false;
    };
  }, []);

  return offers;
}

function previewFromQuote(quote: PlatformOfferQuote): AutoOfferPreview {
  return {
    offerId: quote.offerId,
    name: quote.name,
    badge: offerBadgeText({ discount_type: quote.discountType, value: quote.value }),
    itemsSubtotal: quote.itemsSubtotal,
    totalDiscount: quote.totalDiscount,
  };
}

// Steps 2 and 3 ask for the same quote; keep it a minute so step 3 doesn't flash.
const QUOTE_TTL_MS = 60 * 1000;
type QuoteResult = { ok: true; preview: AutoOfferPreview | null } | { ok: false };
const quoteCache = new Map<string, { at: number; result: QuoteResult }>();

function cachedQuote(key: string | null): QuoteResult | null {
  if (!key) return null;
  const hit = quoteCache.get(key);
  return hit && Date.now() - hit.at < QUOTE_TTL_MS ? hit.result : null;
}

/**
 * The automatic offer this checkout gets: the server's quote
 * (quote_platform_offer, which also knows per-buyer limits), or — when that
 * can't be read — the best of the cached live offers. Pass a null product to
 * switch it off (buying at an accepted Make-an-offer price).
 */
export function useAutoOfferQuote(
  product: (OfferProduct & { id: string }) | null,
  quantity: number,
  buyerEmail?: string | null,
): AutoOfferPreview | null {
  const liveOffers = usePlatformOffers();
  const email = buyerEmail?.trim().toLowerCase() || null;
  const key = product ? `${product.id}:${product.price}:${quantity}:${email ?? ""}` : null;
  const [state, setState] = useState<{ key: string | null; result: QuoteResult | null }>(() => ({ key, result: cachedQuote(key) }));

  useEffect(() => {
    // A cached quote is read during render; only a miss asks the server.
    if (!product || !key || cachedQuote(key)) return;
    let active = true;
    quotePlatformOffer({ items: [{ product_id: product.id, quantity }], buyerEmail: email }).then((res) => {
      const result: QuoteResult = res.ok ? { ok: true, preview: res.quote ? previewFromQuote(res.quote) : null } : { ok: false };
      if (res.ok) quoteCache.set(key, { at: Date.now(), result });
      if (active) setState({ key, result });
    });
    return () => {
      active = false;
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!product) return null;
  const result = (state.key === key ? state.result : null) ?? cachedQuote(key);
  if (!result) return null;
  if (result.ok) return result.preview;

  // The quote couldn't be read: the cached live offers are the next best guess.
  const local = bestAutoOfferForOrder([{ product, quantity }], liveOffers);
  return local
    ? { offerId: local.offer.id, name: local.offer.name, badge: offerBadgeText(local.offer), itemsSubtotal: local.subtotal, totalDiscount: local.totalDiscount }
    : null;
}

/**
 * The sale price to show for one product under the live automatic offers, or
 * null. Feed it to priceDisplay (lib/product-discount) with the seller's deal.
 */
export function useProductSale(product: OfferProduct | null | undefined): { salePrice: number; listPrice: number; badge: string } | null {
  const liveOffers = usePlatformOffers();
  if (!product) return null;
  const best = bestAutoOffer(product, liveOffers);
  return best ? { salePrice: best.salePrice, listPrice: best.listPrice, badge: offerBadgeText(best.offer) } : null;
}
