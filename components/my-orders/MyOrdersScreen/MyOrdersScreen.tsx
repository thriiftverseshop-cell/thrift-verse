import { BackTopBar, UnderlineTabs } from "@/components/_atomic/molecules";
import { InfoBox } from "@/components/atoms/InfoBox";
import { SkeletonLoader } from "@/components/atoms/SkeletonLoader";
import { GuestGate } from "@/components/guest/GuestGate";
import { colors, radius, spacing } from "@/constants/tokens";
import { useAuth } from "@/contexts/AuthContext";
import { useMyOrders } from "@/hooks/useMyOrders";
import { useOpenExplore } from "@/hooks/useOpenExplore";
import { useStartStore } from "@/hooks/useStartStore";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Linking, RefreshControl, ScrollView, StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { BuyingTab } from "../BuyingTab";
import { SellingTab } from "../SellingTab";
import type { MyOrdersScreenProps, MyOrdersTab } from "./MyOrdersScreen.types";

const TABS: { value: MyOrdersTab; label: string }[] = [
  { value: "buying", label: "Buying" },
  { value: "selling", label: "Selling" },
];

/**
 * My Orders (Flow 01 G/G2), opened from the Home package icon. Buying tracks
 * what you bought; Selling is the casual seller's queue. Detail and actions
 * stay on the existing purchase and order screens.
 */
export function MyOrdersScreen({ initialTab }: MyOrdersScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isGuest } = useAuth();
  const [tab, setTab] = useState<MyOrdersTab>(initialTab);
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
      <BackTopBar title="My Orders" onBack={() => router.back()} />
      <UnderlineTabs tabs={TABS} value={tab} onChange={setTab} />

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
          />
        )}
      </ScrollView>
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
