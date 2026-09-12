import type { ActiveFreeDeliveryCampaign } from '@/actions/free-delivery';
import type { ShippingOption } from '@/_components/ShippingOptionSelector';

/**
 * Applying a free-delivery campaign to a cart, client-side.
 *
 * The campaign row carries its own filters (minimum order, covered delivery
 * methods), so once the page has fetched it, it can answer "is delivery free?"
 * for BOTH methods without another round trip — which is what the delivery step
 * needs to badge each option before the buyer has chosen one.
 *
 * These rules mirror resolve_free_delivery_for_checkout() (migration 040). This
 * copy only decides what the buyer is SHOWN: every server action re-resolves
 * the waiver through the RPC before it prices or books anything, so a tampered
 * client just gets charged the real fee. Keep the two in step.
 */

export interface FreeDeliveryQuote {
  /** What the buyer pays for delivery — 0 when the campaign covers it. */
  payableShippingFee: number;
  /** What the platform covers. 0 when no waiver applies. */
  deliveryDiscountAmount: number;
  isFree: boolean;
}

/** Does the campaign cover this delivery method at this basket size? */
export function freeDeliveryApplies(
  campaign: ActiveFreeDeliveryCampaign | null,
  method: 'home' | 'branch',
  itemsSubtotal: number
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
 * that promote the offer before a method has been chosen — a product card or a
 * product page — where the honest claim is "free delivery is available on this
 * order", not which method it applies to.
 */
export function freeDeliveryAvailable(
  campaign: ActiveFreeDeliveryCampaign | null,
  itemsSubtotal: number
): boolean {
  if (!campaign) return false;
  return campaign.deliveryMethods.some((method) =>
    freeDeliveryApplies(campaign, method, itemsSubtotal)
  );
}

/**
 * What this order pays for delivery. `method` is null until the buyer picks
 * one, in which case there is no fee to quote yet.
 */
export function quoteDelivery(
  campaign: ActiveFreeDeliveryCampaign | null,
  method: ShippingOption,
  itemsSubtotal: number,
  listFee: number
): FreeDeliveryQuote {
  // Nothing to waive before a method is chosen or on a zero fee.
  if (!method || listFee <= 0 || !freeDeliveryApplies(campaign, method, itemsSubtotal)) {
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
 * the opposite of what running a campaign is for. So the card states the offer
 * either way, and the copy changes rather than the visibility:
 *   qualifies  -> "FREE DELIVERY", because this item alone earns it
 *   otherwise  -> the threshold, which is the useful thing to know
 *
 * Judged at quantity 1, since that is what clicking the card buys. Never claims
 * free delivery for an item that would not get it on its own.
 */
export interface FreeDeliveryBadge {
  /** True when this item on its own already gets free delivery. */
  qualifies: boolean;
  /** The subtotal that unlocks it. Always set when `qualifies` is false. */
  minOrderAmount: number | null;
}

export function freeDeliveryBadge(
  campaign: ActiveFreeDeliveryCampaign | null,
  itemsSubtotal: number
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
 * already unlocked or there is no minimum.
 */
export function amountToUnlockFreeDelivery(
  campaign: ActiveFreeDeliveryCampaign | null,
  itemsSubtotal: number
): number {
  if (!campaign || campaign.minOrderAmount == null) return 0;
  const missing = campaign.minOrderAmount - itemsSubtotal;
  return missing > 0 ? Math.ceil(missing) : 0;
}
