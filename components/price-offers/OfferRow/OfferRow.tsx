import { OrderHistoryRow } from "@/components/_atomic/molecules";
import { formatRupees } from "@/lib/format-currency";
import { turnLabel } from "@/lib/price-offer-rules";
import { getProductImageUrl } from "@/lib/storage-helpers";
import React from "react";
import { offerAmount, offerBadge, offerDeadline } from "../offerModels";
import type { OfferRowProps } from "./OfferRow.types";

/**
 * One negotiation in the inbox, in the same row as a past order: photo,
 * title, "Asha · Your turn · 23h left", the amount on the table (the agreed
 * one once accepted) over a status pill.
 */
export function OfferRow({ offer, role, onPress }: OfferRowProps) {
  const timeLeft = offerDeadline(offer);
  const meta = [
    offer.counterpart.name,
    turnLabel(offer, role),
    timeLeft ? `${timeLeft} left` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <OrderHistoryRow
      thumb={offer.product.image ? getProductImageUrl(offer.product.image) : undefined}
      title={offer.product.title}
      meta={meta}
      amount={formatRupees(offerAmount(offer))}
      badge={offerBadge(offer.status, role)}
      onPress={onPress}
    />
  );
}
