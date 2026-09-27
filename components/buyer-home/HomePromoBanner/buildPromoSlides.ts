import type { PromoArtVariant, PromoTicketProps } from "@/components/_atomic/molecules";
import type { LiveAd } from "@/lib/ads";
import type { FreeDeliveryCampaign } from "@/lib/database-helpers";
import { formatRupees } from "@/lib/format-currency";

/** A slide the app always knows how to draw: free delivery or Thrift Coins. */
export type BuiltInSlide = Omit<PromoTicketProps, "art" | "onPress"> & {
  type: "builtin";
  id: string;
  art: PromoArtVariant;
  action: "shop" | "coins";
};

/** An ad from the admin panel (text card or cropped image). */
export type AdSlide = { type: "ad"; id: string; ad: LiveAd };

export type PromoSlide = BuiltInSlide | AdSlide;

/**
 * Banner slides, in order: live admin ads (already highest priority first),
 * then the running free-delivery campaign (if any), then the Thrift Coin card.
 * Pure, so the copy rules are easy to read and test.
 */
export function buildPromoSlides(
  campaign: FreeDeliveryCampaign | null,
  coins: number | null,
  ads: LiveAd[] = [],
): PromoSlide[] {
  const slides: PromoSlide[] = ads.map((ad) => ({ type: "ad", id: `ad:${ad.id}`, ad }));

  if (campaign) {
    slides.push({
      type: "builtin",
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
    type: "builtin",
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
