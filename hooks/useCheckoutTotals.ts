import { useFreeDeliveryCampaign } from "@/hooks/useFreeDeliveryCampaign";
import { useThriftcoinSettings } from "@/hooks/useThriftcoinSettings";
import { checkoutTotals } from "@/lib/checkout-totals";
import type { AppliedCheckoutOffer } from "@/lib/database-helpers";
import type { PaymentMethod, ShippingOption } from "@/lib/validations/checkout";

interface Input {
  unitPrice: number;
  quantity: number;
  shipping?: ShippingOption;
  payment?: PaymentMethod;
  appliedOffer: AppliedCheckoutOffer | null;
}

/**
 * Live checkout money for the current choices: loads the free-delivery
 * campaign and coin rates, then runs lib/checkout-totals.
 */
export function useCheckoutTotals({ unitPrice, quantity, shipping, payment, appliedOffer }: Input) {
  const { campaign } = useFreeDeliveryCampaign();
  const settings = useThriftcoinSettings();

  const totals = checkoutTotals({
    unitPrice,
    quantity,
    shipping,
    payment,
    appliedOffer,
    campaign,
    coinsPerNpr: settings.coinsPerNpr,
    rewardPercent: { cod: settings.codRewardPercent, esewa: settings.esewaRewardPercent },
  });

  return { totals, campaign, coinsPerNpr: settings.coinsPerNpr, ratesLoaded: settings.loaded };
}
