import { OfferThreadScreen } from "@/components/price-offers";
import { useLocalSearchParams } from "expo-router";
import React from "react";

/** One negotiation — opened from the inbox, the product page and offer notifications. */
export default function OfferThreadRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <OfferThreadScreen offerId={id} />;
}
