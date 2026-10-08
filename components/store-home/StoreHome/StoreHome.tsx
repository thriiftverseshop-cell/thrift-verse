import { CalloutCard, PROMO_TICKET_HEIGHT, SearchPill } from "@/components/_atomic/molecules";
import { AdCard } from "@/components/ads";
import { FullScreenLoader } from "@/components/atoms/FullScreenLoader";
import { InfoBox } from "@/components/atoms/InfoBox";
import { RefreshScrollView } from "@/components/atoms/RefreshScrollView";
import { useStoreTabBarClearance } from "@/components/navigation/StoreTabBar";
import { colors, spacing } from "@/constants/tokens";
import { useStorefrontLink } from "@/hooks/useStorefrontLink";
import { useStoreHome } from "@/hooks/useStoreHome";
import { useStoreHomeActions } from "@/hooks/useStoreHomeActions";
import React, { useState } from "react";
import { StatusBar, StyleSheet, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MarketplaceSection } from "../MarketplaceSection";
import { RecentOrdersSection } from "../RecentOrdersSection";
import { RevenueBento } from "../RevenueBento";
import { StorefrontCard } from "../StorefrontCard";
import { StoreHomeHeader } from "../StoreHomeHeader";
import { StoreQRSheet } from "../StoreQRSheet";
import { TodaySection } from "../TodaySection";
import type { StoreHomeProps } from "./StoreHome.types";

/**
 * Store Home (store accounts in Seller view) — the store's desk, top to
 * bottom: greeting, search, setup or storefront, a running campaign, the
 * money bento, today's work, recent orders and a peek at the marketplace.
 * Reels moved to My Shop.
 * Data lives in useStoreHome, navigation in useStoreHomeActions; this file
 * only lays the sections out.
 */
export function StoreHome({ scrollRef, searchRef, browseRef }: StoreHomeProps) {
  const home = useStoreHome();
  const actions = useStoreHomeActions();
  const link = useStorefrontLink(home.storefront?.username ?? "", home.storefront?.name ?? "");
  const bottomPadding = useStoreTabBarClearance(32);
  const [qrOpen, setQrOpen] = useState(false);
  const { width } = useWindowDimensions();

  // Only the very first paint waits for the persisted view.
  if (!home.isViewReady) {
    return (
      <SafeAreaView style={styles.screen} edges={["top"]}>
        <StatusBar barStyle="dark-content" />
        <FullScreenLoader backgroundColor={colors.white} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <RefreshScrollView
        ref={scrollRef}
        refreshing={home.refreshing}
        onRefresh={home.onRefresh}
        contentContainerStyle={{ paddingBottom: bottomPadding }}
      >
        <StoreHomeHeader
          firstName={home.firstName}
          handle={home.handle}
          storeName={home.storeName}
          avatarUrl={home.avatarUrl}
          hasUnreadNotifications={home.hasUnreadNotifications}
          onPressNotifications={actions.openNotifications}
        />

        {/* No margin here: SearchPill carries its own 16 above it, and a second
            one on the wrapper is what made this gap read as 32. */}
        <View ref={searchRef} collapsable={false}>
          <SearchPill placeholder="Search items, brands, or stores" onPress={actions.openExplore} />
        </View>

        {home.needsSetup ? (
          <View style={styles.block}>
            <CalloutCard
              title="Start selling on Thriftverse"
              description="Add your seller details to list items and get your store link."
              actionLabel="Set up"
              onPress={actions.openSellerSetup}
            />
          </View>
        ) : null}

        {home.storefront ? (
          <View style={[styles.block, styles.gutter]}>
            <StorefrontCard displayUrl={link.displayUrl} onVisit={link.visit} onCopy={link.copy} onShowQr={() => setQrOpen(true)} />
          </View>
        ) : null}

        {/* A running campaign (Lucky Lakh) — stores can enter too. Hidden
            when none is live or coming soon. */}
        {home.campaignAd ? (
          <View style={[styles.block, styles.gutter]}>
            <AdCard
              ad={home.campaignAd}
              placement="home_hero"
              width={width - spacing.gutter * 2}
              height={PROMO_TICKET_HEIGHT}
              onPress={actions.adPress(home.campaignAd)}
              visible
            />
          </View>
        ) : null}

        {home.ordersFailed ? (
          <InfoBox type="error" message="Some orders couldn't load. Pull down to try again." style={styles.error} />
        ) : null}

        <RevenueBento
          confirmed={home.revenue.confirmedAmount}
          pending={home.revenue.pendingAmount}
          toShip={home.toShip}
          oldestWait={home.oldestWait}
          weekTotal={home.weekly.total}
          weekDelta={home.weekly.delta}
          onOpenEarnings={actions.openEarnings}
          onOpenOrders={actions.openOrders}
          onOpenPerformance={actions.openPerformance}
        />

        <TodaySection tasks={home.today} onOpenOrder={actions.openOrderById} />

        <RecentOrdersSection
          orders={home.recentOrders}
          loading={home.ordersLoading}
          onOpenOrder={actions.openOrder}
          onViewAll={actions.openOrders}
        />

        <View ref={browseRef} collapsable={false}>
          <MarketplaceSection
            products={home.marketplace}
            loading={home.marketplaceLoading}
            onOpenProduct={actions.openProduct}
            onExplore={actions.openExplore}
          />
        </View>
      </RefreshScrollView>

      {home.storefront ? (
        <StoreQRSheet
          visible={qrOpen}
          onClose={() => setQrOpen(false)}
          url={link.url}
          displayUrl={link.displayUrl}
          storeName={home.storefront.name}
          onCopy={link.copy}
          onShare={link.shareQr}
          sharing={link.sharing}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Flow 01 sits on white; the rest of the app uses canvas.
  screen: { flex: 1, backgroundColor: colors.white },
  block: { marginTop: spacing.md },
  gutter: { paddingHorizontal: spacing.gutter },
  error: { marginHorizontal: spacing.gutter, marginTop: spacing.md },
});
