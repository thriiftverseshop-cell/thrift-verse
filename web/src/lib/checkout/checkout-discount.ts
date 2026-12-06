import { resolveAppliedOfferForCheckout, recordOfferCodeUsage } from '@/actions/offer-codes';
import {
  recordAdminOfferCodeUsage,
  resolveAppliedAdminOfferForCheckout,
  type ResolvedCheckoutOffer,
} from '@/actions/admin-offer-codes';
import { createServiceRoleClient } from '@/lib/supabase/server';
import {
  pickCheckoutDiscount,
  type PlatformOfferLineSnapshot,
} from './offer-stacking';

// The one place a checkout decides its item discount (Phase 4, migration 072).
// Every web order path (COD, eSewa, FonePay, the app's eSewa book route) runs
// through resolveCheckoutDiscount, so the stacking rule lives once:
//   seller code → Thriftverse code offer → promo code for a typed code, vs the
//   best automatic Thriftverse offer; the bigger one wins, a tie keeps the
//   automatic offer, never both; nothing at all with an accepted offer price.
//
// Before migration 072 is applied the platform RPCs don't exist: every call
// here then quietly returns "no offer", so checkout keeps working exactly as
// it did (seller + promo codes only).

export interface PlatformOfferQuote {
  offerId: string;
  offerName: string;
  mode: 'auto' | 'code';
  /** The code the buyer typed, for a code offer. */
  code: string | null;
  itemsSubtotal: number;
  totalDiscount: number;
  lines: PlatformOfferLineSnapshot[];
}

export type CheckoutDiscount =
  | { kind: 'none' }
  | { kind: 'platform'; quote: PlatformOfferQuote }
  | { kind: 'seller' | 'admin'; offer: ResolvedCheckoutOffer };

export interface ResolvedCheckoutDiscount {
  discount: CheckoutDiscount;
  /** Rs off the items (0 when nothing applies). */
  discountAmount: number;
  discountedItemsTotal: number;
  /** The best automatic offer, whether or not it won. */
  auto: PlatformOfferQuote | null;
  /** A typed code resolved but saved less than the automatic offer, which was kept. */
  codeLostToAuto: boolean;
}

export interface CheckoutLineRef {
  productId: string;
  quantity: number;
}

const OFFER_CODE_REGEX = /^[A-Z0-9_-]{4,24}$/;

function roundCurrency(value: number) {
  return Math.round(value * 100) / 100;
}

const warned = new Set<string>();
function warnOnce(key: string, ...args: unknown[]) {
  if (warned.has(key)) return;
  warned.add(key);
  console.warn(...args);
}

/** PostgREST "function not found" — migration 072 isn't applied yet. */
function isMissingFunction(error: { code?: string; message?: string } | null) {
  return error?.code === 'PGRST202' || /could not find the function/i.test(error?.message ?? '');
}

function toLines(raw: unknown): PlatformOfferLineSnapshot[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    const line = item as Record<string, unknown>;
    return {
      product_id: String(line.product_id),
      quantity: Number(line.quantity ?? 0),
      unit_price: Number(line.unit_price ?? 0),
      unit_discount: Number(line.unit_discount ?? 0),
      line_discount: Number(line.line_discount ?? 0),
    };
  });
}

function rpcItems(lines: ReadonlyArray<CheckoutLineRef>) {
  return lines.map((line) => ({ product_id: line.productId, quantity: line.quantity }));
}

/**
 * quote_platform_offer: without a code, the single best automatic offer for
 * these items; with a code, only that Thriftverse code offer. Null when
 * nothing applies or the RPC isn't there yet. Prices are read by the RPC.
 */
export async function quotePlatformOffer(params: {
  lines: ReadonlyArray<CheckoutLineRef>;
  code?: string | null;
  buyerEmail?: string | null;
  buyerUserId?: string | null;
}): Promise<PlatformOfferQuote | null> {
  if (params.lines.length === 0) return null;
  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase.rpc('quote_platform_offer', {
      p_items: rpcItems(params.lines),
      p_code: params.code ?? null,
      p_buyer_user_id: params.buyerUserId ?? null,
      p_buyer_email: params.buyerEmail ? params.buyerEmail.trim().toLowerCase() : null,
    });
    if (error) {
      if (isMissingFunction(error)) {
        warnOnce('quote_platform_offer', 'quote_platform_offer not available yet (migration 072):', error.message);
      } else {
        console.error('quote_platform_offer failed:', error);
      }
      return null;
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (!row || !row.offer_id) return null;
    const totalDiscount = roundCurrency(Number(row.total_discount));
    if (!Number.isFinite(totalDiscount) || totalDiscount <= 0) return null;
    return {
      offerId: String(row.offer_id),
      offerName: String(row.offer_name ?? 'Thriftverse offer'),
      mode: row.mode === 'code' ? 'code' : 'auto',
      code: row.mode === 'code' ? (params.code ?? null) : null,
      itemsSubtotal: roundCurrency(Number(row.items_subtotal)),
      totalDiscount,
      lines: toLines(row.lines),
    };
  } catch (error) {
    console.error('quotePlatformOffer threw:', error);
    return null;
  }
}

// ── Holds (migration 074) ──────────────────────────────────────────────────
// The quote above takes no lock, so two buyers could both be quoted an offer's
// LAST use. Before an order is created (COD) or a payment is booked (eSewa /
// FonePay) the checkout claims the offer under the offer lock; the hold counts
// against the offer's caps until the order exists or it expires.

/** How long a hold lasts: COD orders are created straight away; a gateway payment can take a while. */
export const HOLD_TTL_SECONDS = { cod: 10 * 60, gateway: 60 * 60 } as const;

export interface CheckoutHold {
  /** COD: a fresh uuid. eSewa / FonePay: the transaction id saved in payment_metadata. */
  key: string;
  ttlSeconds: number;
}

const OFFER_GONE = 'This offer has just run out, so your total has changed. Please check it and try again.';

/**
 * Claims the Thriftverse offer this checkout was quoted. ok when the hold is
 * the same offer for the same Rs (or migration 074 isn't applied yet — then
 * the old behaviour stands); otherwise the buyer is told the price changed.
 */
async function claimPlatformOfferHold(params: {
  hold: CheckoutHold;
  quote: PlatformOfferQuote;
  lines: ReadonlyArray<CheckoutLineRef>;
  buyerEmail?: string | null;
  buyerUserId?: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase.rpc('claim_platform_offer', {
      p_hold_key: params.hold.key,
      p_items: rpcItems(params.lines),
      p_code: params.quote.mode === 'code' ? params.quote.code : null,
      p_buyer_user_id: params.buyerUserId ?? null,
      p_buyer_email: params.buyerEmail ? params.buyerEmail.trim().toLowerCase() : null,
      p_ttl_seconds: params.hold.ttlSeconds,
    });
    if (error) {
      if (isMissingFunction(error)) {
        warnOnce('claim_platform_offer', 'claim_platform_offer not available yet (migration 074):', error.message);
        return { ok: true };
      }
      console.error('claim_platform_offer failed:', error);
      return { ok: false, error: 'We couldn’t confirm your offer. Please try again.' };
    }
    const row = Array.isArray(data) ? data[0] : data;
    const held =
      row &&
      !row.reason &&
      String(row.offer_id) === params.quote.offerId &&
      Math.abs(roundCurrency(Number(row.total_discount)) - params.quote.totalDiscount) <= 0.01;
    if (held) return { ok: true };

    // Something else came back (used up, or a different offer now wins): give
    // back whatever was held and let the buyer see the new total.
    if (row && !row.reason) await releasePlatformOfferHold(params.hold.key);
    return { ok: false, error: OFFER_GONE };
  } catch (error) {
    console.error('claimPlatformOfferHold threw:', error);
    return { ok: false, error: 'We couldn’t confirm your offer. Please try again.' };
  }
}

/** Gives a hold back straight away (the order or booking didn't go through). Never throws. */
export async function releasePlatformOfferHold(key: string | null | undefined): Promise<void> {
  if (!key) return;
  try {
    const supabase = createServiceRoleClient();
    const { error } = await supabase.rpc('release_platform_offer_hold', { p_hold_key: key });
    if (error && !isMissingFunction(error)) console.error('release_platform_offer_hold failed:', { key, error });
  } catch (error) {
    console.error('releasePlatformOfferHold threw:', { key, error });
  }
}

/** Why a Thriftverse code doesn't apply, in the buyer's words (null = no such code). */
async function platformCodeRefusal(
  code: string,
  lines: ReadonlyArray<CheckoutLineRef>,
  buyerEmail?: string | null
): Promise<string | null> {
  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase.rpc('validate_platform_offer_code', {
      p_code: code,
      p_items: rpcItems(lines),
      p_buyer_email: buyerEmail ? buyerEmail.trim().toLowerCase() : null,
    });
    if (error || !data) return null;
    const result = data as { valid?: boolean; reason?: string | null; min_order?: number | null };
    switch (result.reason) {
      case 'NOT_LIVE':
        return 'This offer code isn’t live right now.';
      case 'USED_UP':
        return 'This offer code has been fully used.';
      case 'ALREADY_USED':
        return 'You’ve already used this offer code.';
      case 'MIN_ORDER':
        return result.min_order
          ? `This offer code needs an order of Rs ${Number(result.min_order).toLocaleString('en-IN')} or more.`
          : 'This offer code needs a bigger order.';
      case 'NOT_ELIGIBLE':
        return 'This offer code doesn’t cover the items in your order.';
      default:
        return null;
    }
  } catch {
    return null;
  }
}

type CodeCandidate =
  | { kind: 'platform'; quote: PlatformOfferQuote; discount: number }
  | { kind: 'seller' | 'admin'; offer: ResolvedCheckoutOffer; discount: number };

/**
 * A typed code: seller code → Thriftverse code offer → promo code, the first
 * that resolves. `platformOnly` is the app's `platformOfferCode` field, which
 * is already known to be a Thriftverse code.
 */
async function resolveTypedCode(params: {
  sellerId: string;
  code: string;
  lines: ReadonlyArray<CheckoutLineRef>;
  itemsSubtotal: number;
  buyerEmail?: string | null;
  buyerUserId?: string | null;
  platformOnly?: boolean;
}): Promise<{ ok: true; candidate: CodeCandidate } | { ok: false; error: string }> {
  const code = params.code.trim().toUpperCase();
  if (!OFFER_CODE_REGEX.test(code)) {
    return { ok: false, error: 'Enter a valid offer code.' };
  }

  if (!params.platformOnly) {
    const seller = await resolveAppliedOfferForCheckout({
      sellerId: params.sellerId,
      code,
      itemsSubtotal: params.itemsSubtotal,
    });
    if (seller.success && seller.offer) {
      return {
        ok: true,
        candidate: {
          kind: 'seller',
          discount: seller.offer.discountAmount,
          offer: {
            source: 'seller',
            offerCodeId: seller.offer.offerCodeId,
            adminOfferCodeId: null,
            code: seller.offer.code,
            discountPercent: seller.offer.discountPercent,
            discountAmount: seller.offer.discountAmount,
            discountedItemsTotal: seller.offer.discountedItemsTotal,
          },
        },
      };
    }
  }

  const platform = await quotePlatformOffer({
    lines: params.lines,
    code,
    buyerEmail: params.buyerEmail,
    buyerUserId: params.buyerUserId,
  });
  if (platform && platform.mode === 'code') {
    return { ok: true, candidate: { kind: 'platform', quote: platform, discount: platform.totalDiscount } };
  }

  if (!params.platformOnly) {
    const admin = await resolveAppliedAdminOfferForCheckout({
      code,
      itemsSubtotal: params.itemsSubtotal,
    });
    if (admin.success && admin.offer) {
      return {
        ok: true,
        candidate: {
          kind: 'admin',
          discount: admin.offer.discountAmount,
          offer: {
            source: 'admin',
            offerCodeId: null,
            adminOfferCodeId: admin.offer.adminOfferCodeId,
            code: admin.offer.code,
            discountPercent: admin.offer.discountPercent,
            discountAmount: admin.offer.discountAmount,
            discountedItemsTotal: admin.offer.discountedItemsTotal,
          },
        },
      };
    }
  }

  const refusal = await platformCodeRefusal(code, params.lines, params.buyerEmail);
  return { ok: false, error: refusal ?? 'Invalid or expired offer code.' };
}

/**
 * The item discount for a checkout, per the stacking rule. `itemsSubtotal`
 * must be the server-priced full subtotal (quoteCheckoutLines, or the accepted
 * offer price). A typed code that matches nothing is an error, as before.
 */
export async function resolveCheckoutDiscount(params: {
  sellerId: string;
  lines: ReadonlyArray<CheckoutLineRef>;
  itemsSubtotal: number;
  code?: string | null;
  /** The app's explicit Thriftverse code field. */
  platformCode?: string | null;
  buyerEmail?: string | null;
  buyerUserId?: string | null;
  /** An accepted make-an-offer price: no Thriftverse offer, no code. */
  priceOfferId?: string | null;
  /**
   * Placing or booking (not previewing): hold the Thriftverse offer if one
   * wins, so its caps can't be oversold. Release it if the order fails.
   */
  hold?: CheckoutHold | null;
}): Promise<{ ok: true; result: ResolvedCheckoutDiscount } | { ok: false; error: string }> {
  const itemsSubtotal = roundCurrency(params.itemsSubtotal);
  const nothing: ResolvedCheckoutDiscount = {
    discount: { kind: 'none' },
    discountAmount: 0,
    discountedItemsTotal: itemsSubtotal,
    auto: null,
    codeLostToAuto: false,
  };

  const typed = params.code?.trim() || null;
  const typedPlatform = params.platformCode?.trim() || null;

  if (params.priceOfferId) {
    if (typed || typedPlatform) {
      return { ok: false, error: 'Discount codes can’t be combined with an offer price.' };
    }
    return { ok: true, result: nothing };
  }
  if (typed && typedPlatform && typed.toUpperCase() !== typedPlatform.toUpperCase()) {
    return { ok: false, error: 'Only one offer code can be used per order.' };
  }

  const [autoQuote, codeResult] = await Promise.all([
    quotePlatformOffer({
      lines: params.lines,
      buyerEmail: params.buyerEmail,
      buyerUserId: params.buyerUserId,
    }),
    typed || typedPlatform
      ? resolveTypedCode({
          sellerId: params.sellerId,
          code: (typedPlatform ?? typed)!,
          lines: params.lines,
          itemsSubtotal,
          buyerEmail: params.buyerEmail,
          buyerUserId: params.buyerUserId,
          platformOnly: Boolean(typedPlatform),
        })
      : Promise.resolve(null),
  ]);

  if (codeResult && !codeResult.ok) return codeResult;

  // The RPC prices the items itself. If that disagrees with the subtotal we
  // charge on (a price changed between the two reads), skip the offer rather
  // than book a discount computed on a different price.
  const consistent = (quote: PlatformOfferQuote | null) =>
    quote && Math.abs(quote.itemsSubtotal - itemsSubtotal) <= 0.01 && quote.totalDiscount < itemsSubtotal
      ? quote
      : null;
  const auto = consistent(autoQuote);
  if (autoQuote && !auto) {
    console.error('Platform offer quote priced the order differently; offer skipped', {
      quoted: autoQuote.itemsSubtotal,
      itemsSubtotal,
    });
  }

  let candidate = codeResult?.ok ? codeResult.candidate : null;
  if (candidate?.kind === 'platform' && !consistent(candidate.quote)) {
    return { ok: false, error: 'Prices just changed. Please refresh and try again.' };
  }

  const pick = pickCheckoutDiscount(auto?.totalDiscount ?? null, candidate?.discount ?? null);
  if (pick.choice !== 'code') candidate = null;

  const holdFor = async (quote: PlatformOfferQuote) =>
    params.hold
      ? claimPlatformOfferHold({
          hold: params.hold,
          quote,
          lines: params.lines,
          buyerEmail: params.buyerEmail,
          buyerUserId: params.buyerUserId,
        })
      : ({ ok: true } as const);

  if (pick.choice === 'auto' && auto) {
    const held = await holdFor(auto);
    if (!held.ok) return held;
    return {
      ok: true,
      result: {
        discount: { kind: 'platform', quote: auto },
        discountAmount: auto.totalDiscount,
        discountedItemsTotal: roundCurrency(itemsSubtotal - auto.totalDiscount),
        auto,
        codeLostToAuto: pick.codeLostToAuto,
      },
    };
  }

  if (candidate) {
    if (candidate.kind === 'platform') {
      const held = await holdFor(candidate.quote);
      if (!held.ok) return held;
    }
    const discountAmount = roundCurrency(candidate.discount);
    return {
      ok: true,
      result: {
        discount:
          candidate.kind === 'platform'
            ? { kind: 'platform', quote: candidate.quote }
            : { kind: candidate.kind, offer: candidate.offer },
        discountAmount,
        discountedItemsTotal:
          candidate.kind === 'platform'
            ? roundCurrency(itemsSubtotal - discountAmount)
            : candidate.offer.discountedItemsTotal,
        auto,
        codeLostToAuto: false,
      },
    };
  }

  return { ok: true, result: { ...nothing, auto } };
}

/** The resolved seller / promo code, if that is what won. */
export function appliedCode(result: ResolvedCheckoutDiscount): ResolvedCheckoutOffer | null {
  return result.discount.kind === 'seller' || result.discount.kind === 'admin'
    ? result.discount.offer
    : null;
}

/** The Thriftverse offer, if that is what won. */
export function appliedPlatformOffer(result: ResolvedCheckoutDiscount): PlatformOfferQuote | null {
  return result.discount.kind === 'platform' ? result.discount.quote : null;
}

/**
 * The discount columns of a payment_metadata row (book step). The platform_*
 * columns only exist after migration 072, so they are only written when a
 * Thriftverse offer actually applies.
 */
export function paymentMetadataDiscountFields(result: ResolvedCheckoutDiscount): Record<string, unknown> {
  const code = appliedCode(result);
  const platform = appliedPlatformOffer(result);
  return {
    offer_code_id: code?.offerCodeId ?? null,
    offer_code_text: code?.code ?? null,
    offer_discount_percent: code?.discountPercent ?? null,
    offer_discount_amount: code?.discountAmount ?? null,
    offer_source: code?.source ?? null,
    admin_offer_code_id: code?.adminOfferCodeId ?? null,
    ...(platform
      ? {
          platform_offer_id: platform.offerId,
          platform_offer_discount: platform.totalDiscount,
          platform_offer_lines: platform.lines,
        }
      : {}),
  };
}

/** The discount fields createOrder / createMultiProductOrder take. */
export function orderDiscountFields(result: ResolvedCheckoutDiscount) {
  const code = appliedCode(result);
  const platform = appliedPlatformOffer(result);
  return {
    offer_code_id: code?.offerCodeId ?? null,
    offer_code_text: code?.code ?? null,
    offer_discount_percent: code?.discountPercent ?? null,
    offer_discount_amount: code?.discountAmount ?? null,
    offer_source: code?.source ?? null,
    admin_offer_code_id: code?.adminOfferCodeId ?? null,
    platform_offer_id: platform?.offerId ?? null,
    platform_offer_discount: platform?.totalDiscount ?? null,
  };
}

/**
 * After a COD order exists: record the seller / promo code use. (A Thriftverse
 * offer is recorded by createOrder itself.) Logged, never thrown: the order is
 * already placed at the quoted price.
 */
export async function recordCodeUsageForOrder(params: {
  result: ResolvedCheckoutDiscount;
  orderId: string;
  sellerId: string;
  buyerEmail: string;
  itemsSubtotal: number;
  finalAmount: number;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const code = appliedCode(params.result);
  if (!code) return;
  if (code.source === 'admin' && code.adminOfferCodeId) {
    const usage = await recordAdminOfferCodeUsage({
      adminOfferCodeId: code.adminOfferCodeId,
      orderId: params.orderId,
      clientEmail: params.buyerEmail,
      itemsSubtotal: params.itemsSubtotal,
      discountAmount: code.discountAmount,
      discountedItemsTotal: code.discountedItemsTotal,
      finalAmount: params.finalAmount,
    });
    if (!usage.success) console.error('Failed to record promo code usage:', usage.error);
    return;
  }
  if (code.offerCodeId && code.discountPercent != null) {
    const usage = await recordOfferCodeUsage({
      offerCodeId: code.offerCodeId,
      ownerUserId: params.sellerId,
      clientEmail: params.buyerEmail,
      orderId: params.orderId,
      itemsSubtotal: params.itemsSubtotal,
      discountPercent: code.discountPercent,
      discountAmount: code.discountAmount,
      discountedItemsTotal: code.discountedItemsTotal,
      finalAmount: params.finalAmount,
      metadata: params.metadata,
    });
    if (!usage.success) console.error('Failed to record offer code usage:', usage.error);
  }
}

/**
 * record_platform_offer_usage, once the order row exists. Idempotent per
 * order, never refuses (the buyer may already have paid), service role only.
 * Errors are logged: the order stands.
 */
export async function recordPlatformOfferUsage(params: {
  offerId: string;
  orderId: string;
  buyerEmail?: string | null;
  buyerUserId?: string | null;
  discount: number;
  /** The checkout's hold (074): it becomes this order's usage instead of a new one. */
  holdKey?: string | null;
}): Promise<void> {
  try {
    const supabase = createServiceRoleClient();
    if (params.holdKey) {
      const { error } = await supabase.rpc('record_platform_offer_hold_usage', {
        p_hold_key: params.holdKey,
        p_offer_id: params.offerId,
        p_order_id: params.orderId,
        p_buyer_user_id: params.buyerUserId ?? null,
        p_buyer_email: params.buyerEmail ? params.buyerEmail.trim().toLowerCase() : null,
        p_discount: roundCurrency(params.discount),
      });
      if (!error) return;
      if (!isMissingFunction(error)) {
        console.error('record_platform_offer_hold_usage failed:', { ...params, error });
        return;
      }
      // Before 074: record the 072 way below.
    }
    const { error } = await supabase.rpc('record_platform_offer_usage', {
      p_offer_id: params.offerId,
      p_order_id: params.orderId,
      p_buyer_user_id: params.buyerUserId ?? null,
      p_buyer_email: params.buyerEmail ? params.buyerEmail.trim().toLowerCase() : null,
      p_discount: roundCurrency(params.discount),
    });
    if (error) console.error('record_platform_offer_usage failed:', { ...params, error });
  } catch (error) {
    console.error('recordPlatformOfferUsage threw:', { ...params, error });
  }
}
