import { useFreeDeliveryCampaign } from "@/hooks/useFreeDeliveryCampaign";
import { useThriftcoinSettings } from "@/hooks/useThriftcoinSettings";
import { type AutoOfferPreview, checkoutTotals } from "@/lib/checkout-totals";
import type { AppliedCheckoutOffer } from "@/lib/database-helpers";
import type { PaymentMethod, ShippingOption } from "@/lib/validations/checkout";

interface Input {
  unitPrice: number;
  quantity: number;
  shipping?: ShippingOption;
  payment?: PaymentMethod;
  appliedOffer: AppliedCheckoutOffer | null;
  /** From useAutoOfferQuote, through checkoutPricing (null under an accepted offer price). */
  autoOffer?: AutoOfferPreview | null;
}

/**
 * Live checkout money for the current choices: loads the free-delivery
 * campaign and coin rates, then runs lib/checkout-totals (which also picks
 * between a typed code and the automatic Thriftverse offer).
 */
export function useCheckoutTotals({ unitPrice, quantity, shipping, payment, appliedOffer, autoOffer }: Input) {
  const { campaign } = useFreeDeliveryCampaign();
  const settings = useThriftcoinSettings();

  const totals = checkoutTotals({
    unitPrice,
    quantity,
    shipping,
    payment,
    appliedOffer,
    autoOffer,
    campaign,
    coinsPerNpr: settings.coinsPerNpr,
    rewardPercent: { cod: settings.codRewardPercent, esewa: settings.esewaRewardPercent },
  });

  return { totals, campaign, coinsPerNpr: settings.coinsPerNpr, ratesLoaded: settings.loaded };
}
