import type { AppliedCheckoutOffer, FreeDeliveryCampaign } from "@/lib/database-helpers";
import { formatRupees } from "@/lib/format-currency";
import { quoteDelivery } from "@/lib/free-delivery";
import { codeBeatsAuto } from "@/lib/platform-offers";
import type { PaymentMethod, ShippingOption } from "@/lib/validations/checkout";

/**
 * Everything the checkout screens show about money, from one place — step 2,
 * step 3 and the eSewa hand-off all agree. The server re-prices on submit;
 * these are previews. No React here.
 */

/**
 * The automatic Thriftverse offer this order gets (quote_platform_offer, or
 * the cached live offers when the quote can't be read).
 */
export interface AutoOfferPreview {
  offerId: string;
  name: string;
  /** "15% off" / "Rs 200 off". */
  badge: string;
  /** The full item subtotal it was worked out on. */
  itemsSubtotal: number;
  /** Rs off the whole order. */
  totalDiscount: number;
}

export interface CheckoutTotalsInput {
  unitPrice: number;
  quantity: number;
  shipping?: ShippingOption;
  payment?: PaymentMethod;
  appliedOffer: AppliedCheckoutOffer | null;
  /** The automatic Thriftverse offer, or null (none live, or buying at an accepted offer price). */
  autoOffer?: AutoOfferPreview | null;
  campaign: FreeDeliveryCampaign | null;
  /** Coins per rupee (thriftcoin_settings.coins_per_npr). */
  coinsPerNpr: number;
  /** Reward % by money method (thriftcoin_settings). */
  rewardPercent: { cod: number; esewa: number };
}

export interface CheckoutTotals {
  subtotal: number;
  /** Offer-code discount that actually applies (0 for coins, a stale code, or one the automatic offer beats). */
  discount: number;
  /** The automatic Thriftverse offer's discount, when it applies instead of a code. */
  platformOfferDiscount: number;
  /** The automatic offer that applies, or null. */
  platformOffer: AutoOfferPreview | null;
  /** A valid code that saves less than the automatic offer — the offer was kept. */
  codeKeptOffer: boolean;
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
  const { unitPrice, quantity, shipping, payment, appliedOffer, autoOffer, campaign, coinsPerNpr, rewardPercent } = input;
  const subtotal = unitPrice * quantity;
  const payingWithCoins = payment === "thriftcoin";

  // A code only counts while the basket still matches what it was validated
  // against, and never on a coin payment. Same for the automatic offer's
  // quote — but that one does apply to coin payments.
  const codeDiscount =
    !payingWithCoins && appliedOffer && appliedOffer.itemsSubtotal === subtotal ? appliedOffer.discountAmount : 0;
  const auto = autoOffer && autoOffer.itemsSubtotal === subtotal && autoOffer.totalDiscount > 0 ? autoOffer : null;
  const autoDiscount = auto?.totalDiscount ?? 0;

  // One discount per order: a code replaces the automatic offer only when it
  // gives more (a tie keeps the offer). The server makes the same call.
  const useCode = codeDiscount > 0 && codeBeatsAuto(codeDiscount, autoDiscount);
  const discount = useCode ? codeDiscount : 0;
  const platformOfferDiscount = useCode ? 0 : autoDiscount;

  const delivery = quoteDelivery(campaign, shipping, subtotal);
  const total = subtotal - discount - platformOfferDiscount + delivery.payableShippingFee;
  const earnPercent = payment === "esewa" ? rewardPercent.esewa : rewardPercent.cod;

  return {
    subtotal,
    discount,
    platformOfferDiscount,
    platformOffer: platformOfferDiscount > 0 ? auto : null,
    codeKeptOffer: codeDiscount > 0 && !useCode,
    shippingFee: delivery.payableShippingFee,
    deliveryDiscount: delivery.deliveryDiscountAmount,
    total,
    // Coins cover items + delivery; the automatic offer counts, codes don't.
    coinCost: Math.round((subtotal - platformOfferDiscount + delivery.payableShippingFee) * coinsPerNpr),
    coinsEarned: payingWithCoins ? 0 : Math.floor((total * earnPercent) / 100),
  };
}

/**
 * What the item costs in this checkout. Normally the list price × the chosen
 * quantity with any discount code and the automatic Thriftverse offer.
 * Buying with an accepted offer (Make an offer) it's the offer's unit price,
 * always one piece, and never a discount code or Thriftverse offer on top —
 * the server enforces the same (068, 072).
 */
export function checkoutPricing(input: {
  listPrice: number;
  quantity: number;
  appliedOffer: AppliedCheckoutOffer | null;
  autoOffer?: AutoOfferPreview | null;
  priceOffer: { unitPrice: number } | null;
}): { unitPrice: number; quantity: number; appliedOffer: AppliedCheckoutOffer | null; autoOffer: AutoOfferPreview | null } {
  const { listPrice, quantity, appliedOffer, autoOffer, priceOffer } = input;
  if (priceOffer) return { unitPrice: priceOffer.unitPrice, quantity: 1, appliedOffer: null, autoOffer: null };
  return { unitPrice: listPrice, quantity, appliedOffer, autoOffer: autoOffer ?? null };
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
