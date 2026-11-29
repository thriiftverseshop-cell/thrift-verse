import { BackTopBar, CircleIconButton, UnderlineTabs, type UnderlineTab } from "@/components/_atomic/molecules";
import { InfoBox } from "@/components/atoms/InfoBox";
import { SkeletonLoader } from "@/components/atoms/SkeletonLoader";
import { GuestGate } from "@/components/guest/GuestGate";
import { OffersInbox } from "@/components/price-offers";
import { colors, radius, spacing } from "@/constants/tokens";
import { useAuth } from "@/contexts/AuthContext";
import { useMyOrders } from "@/hooks/useMyOrders";
import { useOpenExplore } from "@/hooks/useOpenExplore";
import { useMakeOfferEnabled, useOffersAwaitingMe } from "@/hooks/usePriceOffers";
import { useStartStore } from "@/hooks/useStartStore";
import { formatRupees } from "@/lib/format-currency";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Linking, RefreshControl, ScrollView, StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { BuyingTab } from "../BuyingTab";
import { SellingTab } from "../SellingTab";
import type { MyOrdersScreenProps, MyOrdersTab } from "./MyOrdersScreen.types";

const TABS: UnderlineTab<MyOrdersTab>[] = [
  { value: "buying", label: "Buying", icon: "bag" },
  { value: "selling", label: "Selling", icon: "tag" },
];

/**
 * My Orders (Flow 01 G/G2), opened from the Home package icon. Buying tracks
 * what you bought; Selling is the casual seller's queue, with the earnings
 * card on top. Sellers get the sales report (Performance) from the chart icon
 * top right. Detail and actions stay on the existing purchase and order screens.
 * With Make an offer on, a third tab holds the offers inbox — Received and
 * Sent, since closets both buy and sell.
 */
export function MyOrdersScreen({ initialTab }: MyOrdersScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isGuest } = useAuth();
  const offersOn = useMakeOfferEnabled();
  const awaiting = useOffersAwaitingMe();
  const [chosenTab, setTab] = useState<MyOrdersTab>(initialTab);
  // The flag can be off (or turn off) while ?tab=offers asks for it.
  const tab = chosenTab === "offers" && !offersOn ? "buying" : chosenTab;
  const waiting = awaiting.asSeller + awaiting.asBuyer;
  const tabs: UnderlineTab<MyOrdersTab>[] = offersOn
    ? [...TABS, { value: "offers", label: waiting > 0 ? `Offers (${waiting})` : "Offers", icon: "comment" }]
    : TABS;
  const orders = useMyOrders();
  const openExplore = useOpenExplore();
  const startStore = useStartStore();

  if (isGuest) {
    return (
      <GuestGate
        title="Sign in to see your orders"
        description="Track what you've bought and ship what you've sold."
        icon="package"
        onBack={() => router.back()}
        returnTo="/my-orders"
      />
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <BackTopBar
        title="My Orders"
        onBack={() => router.back()}
        right={
          orders.isSeller ? (
            <CircleIconButton
              icon="chart"
              accessibilityLabel="Sales report"
              onPress={() => router.push("/performance" as never)}
            />
          ) : null
        }
      />
      <UnderlineTabs tabs={tabs} value={tab} onChange={setTab} fill />

      {tab === "offers" ? (
        <OffersInbox showSent initialRole="seller" bottomPadding={insets.bottom + spacing.lg} />
      ) : (
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.lg }]}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={orders.refreshing} onRefresh={orders.refresh} tintColor={colors.ink} />}
        >
          {orders.failed ? (
            <InfoBox type="error" message="Some orders couldn't load. Pull down to try again." style={styles.error} />
          ) : null}

          {orders.loading ? (
            <View style={styles.skeletons}>
              <SkeletonLoader width="100%" height={236} borderRadius={radius.card} />
              <SkeletonLoader width="100%" height={236} borderRadius={radius.card} />
            </View>
          ) : tab === "buying" ? (
            <BuyingTab
              ongoing={orders.buying.ongoing}
              past={orders.buying.past}
              onOpenOrder={(order) => router.push(`/purchase/${order.id}` as never)}
              onHelp={() => router.push("/settings/help-support" as never)}
              onExplore={() => openExplore()}
            />
          ) : (
            <SellingTab
              ongoing={orders.selling.ongoing}
              past={orders.selling.past}
              onOpenSale={(order) => router.push(`/order/${order.id}` as never)}
              onCallBuyer={(phone) => Linking.openURL(`tel:${phone}`).catch(() => {})}
              onAddItem={() => router.push("/(tabs)/product" as never)}
              onStartStore={startStore}
              earnings={{
                available: formatRupees(Math.floor(orders.earnings.available)),
                pending: orders.earnings.pending > 0 ? formatRupees(Math.floor(orders.earnings.pending)) : undefined,
              }}
              onOpenEarnings={() => router.push("/(tabs)/earnings" as never)}
            />
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Flow 01 sits on white; the rest of the app uses canvas.
  screen: { flex: 1, backgroundColor: colors.white },
  content: { flexGrow: 1 },
  error: { marginHorizontal: spacing.gutter, marginTop: spacing.md },
  skeletons: { gap: 12, paddingTop: spacing.md, paddingHorizontal: spacing.gutter },
});
