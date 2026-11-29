import type { AppliedCheckoutOffer, FreeDeliveryCampaign } from "@/lib/database-helpers";
import { formatRupees } from "@/lib/format-currency";
import { quoteDelivery } from "@/lib/free-delivery";
import type { PaymentMethod, ShippingOption } from "@/lib/validations/checkout";

/**
 * Everything the checkout screens show about money, from one place — step 2,
 * step 3 and the eSewa hand-off all agree. The server re-prices on submit;
 * these are previews. No React here.
 */

export interface CheckoutTotalsInput {
  unitPrice: number;
  quantity: number;
  shipping?: ShippingOption;
  payment?: PaymentMethod;
  appliedOffer: AppliedCheckoutOffer | null;
  campaign: FreeDeliveryCampaign | null;
  /** Coins per rupee (thriftcoin_settings.coins_per_npr). */
  coinsPerNpr: number;
  /** Reward % by money method (thriftcoin_settings). */
  rewardPercent: { cod: number; esewa: number };
}

export interface CheckoutTotals {
  subtotal: number;
  /** Offer-code discount that actually applies (0 for coins or a stale code). */
  discount: number;
  /** What the buyer pays for delivery — 0 under a free-delivery campaign. */
  shippingFee: number;
  /** What a campaign covers for the buyer. */
  deliveryDiscount: number;
  total: number;
  /** Coins a Thrift Coins payment would deduct. */
  coinCost: number;
  /** Coins earned when a money order completes (0 for coin payments). */
  coinsEarned: number;
}

export function checkoutTotals(input: CheckoutTotalsInput): CheckoutTotals {
  const { unitPrice, quantity, shipping, payment, appliedOffer, campaign, coinsPerNpr, rewardPercent } = input;
  const subtotal = unitPrice * quantity;
  const payingWithCoins = payment === "thriftcoin";

  // A code only counts while the basket still matches what it was validated
  // against, and never on a coin payment.
  const discount =
    !payingWithCoins && appliedOffer && appliedOffer.itemsSubtotal === subtotal ? appliedOffer.discountAmount : 0;

  const delivery = quoteDelivery(campaign, shipping, subtotal);
  const total = subtotal - discount + delivery.payableShippingFee;
  const earnPercent = payment === "esewa" ? rewardPercent.esewa : rewardPercent.cod;

  return {
    subtotal,
    discount,
    shippingFee: delivery.payableShippingFee,
    deliveryDiscount: delivery.deliveryDiscountAmount,
    total,
    // Coins cover items + delivery; offer codes don't apply to them.
    coinCost: Math.round((subtotal + delivery.payableShippingFee) * coinsPerNpr),
    coinsEarned: payingWithCoins ? 0 : Math.floor((total * earnPercent) / 100),
  };
}

/**
 * What the item costs in this checkout. Normally the list price × the chosen
 * quantity with any discount code. Buying with an accepted offer (Make an
 * offer) it's the offer's unit price, always one piece, and never a discount
 * code on top — the server enforces the same (068).
 */
export function checkoutPricing(input: {
  listPrice: number;
  quantity: number;
  appliedOffer: AppliedCheckoutOffer | null;
  priceOffer: { unitPrice: number } | null;
}): { unitPrice: number; quantity: number; appliedOffer: AppliedCheckoutOffer | null } {
  const { listPrice, quantity, appliedOffer, priceOffer } = input;
  if (priceOffer) return { unitPrice: priceOffer.unitPrice, quantity: 1, appliedOffer: null };
  return { unitPrice: listPrice, quantity, appliedOffer };
}

/** "Offer price Rs 90 (list Rs 100)" — the list part only when it differs. */
export function offerPriceLine(unitPrice: number, listPrice: number): string {
  const offer = `Offer price ${formatRupees(unitPrice)}`;
  return listPrice > unitPrice ? `${offer} (list ${formatRupees(listPrice)})` : offer;
}

/** Step 3's pay button speaks the method's language. */
export function payButtonLabel(payment: PaymentMethod | undefined, total: string): string {
  if (payment === "esewa") return `Pay ${total}`;
  if (payment === "thriftcoin") return "Place order with Thrift Coins";
  return `Place order · ${total}`;
}
