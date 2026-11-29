import { EmptyState, ListGroup, SegmentedTabs, type SegmentedTab } from "@/components/_atomic/molecules";
import { InfoBox } from "@/components/atoms/InfoBox";
import { SkeletonLoader } from "@/components/atoms/SkeletonLoader";
import { colors, radius, spacing } from "@/constants/tokens";
import { useMyPriceOffers, useOffersAwaitingMe } from "@/hooks/usePriceOffers";
import { isActive, type PriceOfferRole } from "@/lib/price-offer-rules";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { OfferRow } from "../OfferRow";
import type { OffersInboxProps } from "./OffersInbox.types";

const EMPTY: Record<PriceOfferRole, { title: string; description: string }> = {
  seller: {
    title: "No offers yet",
    description: "Set a listing to “Open to offers” and buyers can name their price. You accept, counter or decline.",
  },
  buyer: {
    title: "You haven't made an offer",
    description: "Look for “Open to offers” on a listing and tap Make an offer.",
  },
};

/** One side's list: what's still going first, then what's finished. */
function OfferList({ role, bottomPadding }: { role: PriceOfferRole; bottomPadding: number }) {
  const router = useRouter();
  const { offers, loading, failed, refreshing, refresh } = useMyPriceOffers(role);
  const active = offers.filter((offer) => isActive(offer.status));
  const past = offers.filter((offer) => !isActive(offer.status));

  const rows = (list: typeof offers) =>
    list.map((offer) => (
      <OfferRow key={offer.id} offer={offer} role={role} onPress={() => router.push(`/offers/${offer.id}` as never)} />
    ));

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.ink} />}
    >
      {failed ? <InfoBox type="error" message="Offers couldn't load. Pull down to try again." /> : null}

      {loading ? (
        <View style={styles.skeletons}>
          <SkeletonLoader width="100%" height={72} borderRadius={radius.card} />
          <SkeletonLoader width="100%" height={72} borderRadius={radius.card} />
        </View>
      ) : offers.length === 0 ? (
        failed ? null : (
          <View style={styles.empty}>
            <EmptyState icon="tag" {...EMPTY[role]} />
          </View>
        )
      ) : (
        <>
          <ListGroup label="Active">{rows(active)}</ListGroup>
          <ListGroup label="Past">{rows(past)}</ListGroup>
        </>
      )}
    </ScrollView>
  );
}

/**
 * The offers inbox: Received (I'm the seller) and Sent (I'm the buyer), or
 * Received alone for stores. Shared by `/offers` and My Orders' Offers tab.
 * Each tab mounts its own list, so switching never flashes the other side's
 * offers.
 */
export function OffersInbox({ showSent, initialRole, bottomPadding }: OffersInboxProps) {
  const awaiting = useOffersAwaitingMe();
  const [role, setRole] = useState<PriceOfferRole>(showSent ? initialRole : "seller");

  const tabs: SegmentedTab<PriceOfferRole>[] = [
    { value: "seller", label: "Received", count: awaiting.asSeller || undefined },
    { value: "buyer", label: "Sent", count: awaiting.asBuyer || undefined },
  ];

  return (
    <View style={styles.flex}>
      {showSent ? (
        <View style={styles.segments}>
          <SegmentedTabs tabs={tabs} value={role} onChange={setRole} accessibilityLabel="Offers received or sent" />
        </View>
      ) : null}
      <OfferList key={role} role={role} bottomPadding={bottomPadding} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  segments: { paddingTop: 12, paddingHorizontal: spacing.gutter },
  content: { flexGrow: 1, gap: spacing.lg, paddingTop: spacing.md, paddingHorizontal: spacing.gutter },
  skeletons: { gap: 12 },
  empty: { flexGrow: 1, justifyContent: "center", paddingBottom: spacing.xxl },
});
