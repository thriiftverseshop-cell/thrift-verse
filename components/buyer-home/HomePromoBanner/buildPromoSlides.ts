import type { PromoArtVariant, PromoTicketProps } from "@/components/_atomic/molecules";
import type { FreeDeliveryCampaign } from "@/lib/database-helpers";
import { formatRupees } from "@/lib/format-currency";

export type PromoSlide = Omit<PromoTicketProps, "art" | "onPress"> & {
  id: string;
  art: PromoArtVariant;
  action: "shop" | "coins";
};

/**
 * Banner slides, in order: the running free-delivery campaign (if any), then
 * the Thrift Coin card. Pure, so the copy rules are easy to read and test.
 */
export function buildPromoSlides(
  campaign: FreeDeliveryCampaign | null,
  coins: number | null,
): PromoSlide[] {
  const slides: PromoSlide[] = [];

  if (campaign) {
    slides.push({
      id: "free-delivery",
      label: campaign.name,
      headline: "FREE ",
      highlight: "DELIVERY",
      ctaLabel: "Shop now →",
      caption: campaign.minOrderAmount ? `on ${formatRupees(campaign.minOrderAmount)}+` : undefined,
      art: "polaroids",
      action: "shop",
    });
  }

  slides.push({
    id: "coins",
    label: "Thrift Coins",
    ...(coins === null
      ? { eyebrow: "EARN", headline: "COINS ", highlight: "ON ORDERS", ctaLabel: "Sign in →" }
      : { eyebrow: "YOU HAVE", headline: `${coins.toLocaleString()} `, highlight: "COINS", ctaLabel: "Top up →" }),
    art: "coins",
    action: "coins",
  });

  return slides;
}
