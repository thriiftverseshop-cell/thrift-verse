/**
 * One item discount per order: which one wins, and who pays for it.
 *
 * Pure (no imports beyond the pure offer math), so it can be mirrored and
 * tested from the app's jest. The web has no test runner of its own.
 *
 * Order of play (Phase 4, migration 072):
 *  1. An accepted make-an-offer price → no Thriftverse offer, no code.
 *  2. The best automatic Thriftverse offer for the order.
 *  3. A typed code (seller code → Thriftverse code offer → promo code, first
 *     that resolves) replaces it only when it saves MORE. A tie keeps the
 *     automatic offer. Never both.
 *  4. Free delivery always stacks (handled elsewhere).
 */

import { codeBeatsAuto } from '@/lib/platform-offers';

export type DiscountChoice = 'none' | 'auto' | 'code';

export interface DiscountPick {
  choice: DiscountChoice;
  /** A code resolved but saved less than (or the same as) the automatic offer, so the offer was kept. */
  codeLostToAuto: boolean;
}

/**
 * @param autoDiscount the best automatic offer's total discount (null / 0 = none)
 * @param codeDiscount the typed code's discount, or null when no code resolved
 */
export function pickCheckoutDiscount(
  autoDiscount: number | null | undefined,
  codeDiscount: number | null | undefined
): DiscountPick {
  const auto = Number(autoDiscount ?? 0);
  const hasAuto = Number.isFinite(auto) && auto > 0;
  const hasCode = codeDiscount != null && Number.isFinite(Number(codeDiscount));

  if (hasCode && (!hasAuto || codeBeatsAuto(Number(codeDiscount), auto))) {
    return { choice: 'code', codeLostToAuto: false };
  }
  if (hasAuto) return { choice: 'auto', codeLostToAuto: hasCode };
  return { choice: 'none', codeLostToAuto: false };
}

function round2(value: number) {
  return Math.round(value * 100) / 100;
}

/**
 * Money split for a discount Thriftverse pays for (a Thriftverse offer or a
 * promo code): the seller is paid on the FULL item price, and the discount and
 * any free delivery come out of the platform's fee (which may go negative).
 * The fee is worked out at feeRate (default 5%); the orders trigger (085)
 * then moves it to the seller's own rate.
 * Same formula as create_buyer_cod_order (068 / 072).
 */
export function platformFundedEarnings(params: {
  itemsSubtotal: number;
  discount: number;
  deliveryDiscount?: number | null;
  feeRate?: number;
}): { sellersEarning: number; platformEarnings: number } {
  const rate = params.feeRate ?? 0.05;
  const fee = round2(params.itemsSubtotal * rate);
  return {
    sellersEarning: round2(params.itemsSubtotal - fee),
    platformEarnings: round2(fee - params.discount - (params.deliveryDiscount ?? 0)),
  };
}

export interface PlatformOfferLineSnapshot {
  product_id: string;
  quantity?: number;
  unit_price?: number;
  unit_discount: number;
  line_discount: number;
}

/**
 * Checks a stored platform-offer snapshot (payment_metadata) against the
 * booked totals before an order is settled from it. Returns the discount, or
 * null when the snapshot doesn't add up.
 */
export function checkPlatformOfferSnapshot(params: {
  discount: unknown;
  lines: unknown;
  itemsSubtotal: number;
  discountedItemsTotal: number;
}): { discount: number; lines: PlatformOfferLineSnapshot[] } | null {
  const discount = Number(params.discount);
  if (!Number.isFinite(discount) || discount <= 0) return null;
  if (discount >= params.itemsSubtotal) return null;
  if (Math.abs(params.discountedItemsTotal - (params.itemsSubtotal - discount)) > 0.01) {
    return null;
  }
  if (!Array.isArray(params.lines)) return null;
  const lines: PlatformOfferLineSnapshot[] = [];
  for (const raw of params.lines) {
    const line = raw as Record<string, unknown>;
    const lineDiscount = Number(line?.line_discount);
    const unitDiscount = Number(line?.unit_discount);
    if (typeof line?.product_id !== 'string') return null;
    if (!Number.isFinite(lineDiscount) || lineDiscount < 0) return null;
    lines.push({
      product_id: line.product_id,
      quantity: line.quantity != null ? Number(line.quantity) : undefined,
      unit_price: line.unit_price != null ? Number(line.unit_price) : undefined,
      unit_discount: Number.isFinite(unitDiscount) ? unitDiscount : 0,
      line_discount: lineDiscount,
    });
  }
  const sum = lines.reduce((total, line) => total + line.line_discount, 0);
  if (Math.abs(sum - discount) > 0.01) return null;
  return { discount, lines };
}

/** product_id → that line's discount (0 for lines the offer doesn't cover). */
export function lineDiscountMap(
  lines: ReadonlyArray<{ product_id: string; line_discount: number }> | null | undefined
): Map<string, number> {
  const map = new Map<string, number>();
  for (const line of lines ?? []) {
    map.set(line.product_id, (map.get(line.product_id) ?? 0) + Number(line.line_discount || 0));
  }
  return map;
}
