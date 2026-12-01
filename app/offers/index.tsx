import { OffersInboxScreen } from "@/components/price-offers";
import { useLocalSearchParams } from "expo-router";
import React from "react";

/** Offers inbox — `?tab=sent` opens on Sent, otherwise Received. */
export default function OffersRoute() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  return <OffersInboxScreen initialTab={tab === "sent" ? "sent" : "received"} />;
}
