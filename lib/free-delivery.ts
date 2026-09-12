import type { FreeDeliveryCampaign } from "@/lib/database-helpers";
import { SHIPPING_FEES, ShippingOption } from "@/lib/validations/checkout";

/**
 * Applying a free-delivery campaign to a cart.
 *
 * The campaign row itself carries its filters (minimum order, covered delivery
 * methods), so once the client has fetched it via getActiveFreeDeliveryCampaign()
 * it can answer "is delivery free?" for BOTH methods without another round trip
 * — which is what the delivery step needs to badge each option as the buyer
 * looks at them, before anything is chosen.
 *
 * These rules deliberately mirror resolve_free_delivery_for_checkout() and
 * lock_free_delivery_for_order() (migrations 040 / 041). This copy only ever
 * decides what the buyer is SHOWN; the price they are charged is re-resolved in
 * the order RPC under a row lock, so a campaign that hits its cap between the
 * preview and the submit is caught server-side and the buyer is charged the
 * real fee. Keep the three in step.
 */

export interface FreeDeliveryQuote {
  /** What the buyer pays for delivery — 0 when the campaign covers it. */
  payableShippingFee: number;
  /** What the platform covers. 0 when no waiver applies. */
  deliveryDiscountAmount: number;
  /** True when this order's delivery is free. */
  isFree: boolean;
}

/**
 * Does the campaign cover this delivery method at this basket size? Answers the
 * per-method question the delivery step asks, independent of what is selected.
 */
export function freeDeliveryApplies(
  campaign: FreeDeliveryCampaign | null,
  method: ShippingOption,
  itemsSubtotal: number,
): boolean {
  if (!campaign) return false;
  if (!campaign.deliveryMethods.includes(method)) return false;
  // The minimum is measured on the ITEM subtotal, never on shipping.
  if (
    campaign.minOrderAmount != null &&
    itemsSubtotal < campaign.minOrderAmount
  ) {
    return false;
  }
  return true;
}

/**
 * Does the campaign cover ANY delivery method at this basket size? For places
 * that promote the offer before a method has been chosen — a product page,
 * say — where the honest claim is "free delivery is available on this order",
 * not which method it applies to.
 */
export function freeDeliveryAvailable(
  campaign: FreeDeliveryCampaign | null,
  itemsSubtotal: number,
): boolean {
  if (!campaign) return false;
  return campaign.deliveryMethods.some((method) =>
    freeDeliveryApplies(campaign, method, itemsSubtotal),
  );
}

/**
 * What this order pays for delivery. `method` is undefined until the buyer
 * picks one, in which case there is no fee to quote yet.
 */
export function quoteDelivery(
  campaign: FreeDeliveryCampaign | null,
  method: ShippingOption | undefined,
  itemsSubtotal: number,
): FreeDeliveryQuote {
  if (!method) {
    return { payableShippingFee: 0, deliveryDiscountAmount: 0, isFree: false };
  }

  const listFee = SHIPPING_FEES[method];

  if (!freeDeliveryApplies(campaign, method, itemsSubtotal)) {
    return {
      payableShippingFee: listFee,
      deliveryDiscountAmount: 0,
      isFree: false,
    };
  }

  return {
    payableShippingFee: 0,
    deliveryDiscountAmount: listFee,
    isFree: true,
  };
}

/**
 * What a product card should say about free delivery, or null for nothing.
 *
 * A campaign with a minimum order splits items in two, and a card that only
 * spoke up for the qualifying half would stay silent on most of the catalogue —
 * which is the opposite of what running a campaign is for. So the card states
 * the offer either way, and the copy changes rather than the visibility:
 *   qualifies  -> "FREE DELIVERY", because this item alone earns it
 *   otherwise  -> the threshold, which is the useful thing to know
 *
 * Judged at quantity 1, since that is what tapping the card buys. Never claims
 * free delivery for an item that would not get it on its own.
 */
export interface FreeDeliveryBadge {
  /** True when this item on its own already gets free delivery. */
  qualifies: boolean;
  /** The subtotal that unlocks it. Always set when `qualifies` is false. */
  minOrderAmount: number | null;
}

export function freeDeliveryBadge(
  campaign: FreeDeliveryCampaign | null,
  itemsSubtotal: number,
): FreeDeliveryBadge | null {
  if (!campaign) return null;

  if (freeDeliveryAvailable(campaign, itemsSubtotal)) {
    return { qualifies: true, minOrderAmount: null };
  }

  // Not qualifying with no minimum to quote means the campaign covers no
  // method we can offer — nothing honest to say, so say nothing.
  if (campaign.minOrderAmount == null) return null;

  return { qualifies: false, minOrderAmount: campaign.minOrderAmount };
}

/**
 * How much more the buyer must add to unlock the waiver, or 0 when it is
 * already unlocked / unreachable. Drives the "add Rs. X more for free delivery"
 * nudge — the one piece of campaign copy that changes as the cart grows.
 */
export function amountToUnlockFreeDelivery(
  campaign: FreeDeliveryCampaign | null,
  itemsSubtotal: number,
): number {
  if (!campaign || campaign.minOrderAmount == null) return 0;
  const missing = campaign.minOrderAmount - itemsSubtotal;
  return missing > 0 ? Math.ceil(missing) : 0;
}
