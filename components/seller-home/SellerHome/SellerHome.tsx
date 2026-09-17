import { FullScreenLoader } from "@/components/atoms/FullScreenLoader";
import { RefreshScrollView } from "@/components/atoms/RefreshScrollView";
import {
  HomeBrowseSection,
  HomeExploreSearchBar,
  HomeGreetingHeader,
  HomeRecentOrders,
  RevenueOverview,
  SellerSetupBanner,
  StorefrontCard,
  WeeklyPerformanceCard,
} from "@/components/home-v2";
import { colors } from "@/constants/tokens";
import { useSellerHomeDashboard } from "@/hooks/useSellerHomeDashboard";
import { isSellerOnboardingComplete } from "@/lib/onboarding";
import React from "react";
import { StatusBar, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { SellerHomeProps } from "./SellerHome.types";

/**
 * Seller Home (store accounts in Seller view) — the existing store dashboard,
 * unchanged. Picking Buyer view in its header switches the whole app to the
 * Flow 01 closet layout (useIsClosetLayout), so this screen only ever renders
 * the dashboard. A v2.1 redesign comes after the closet side.
 */
export function SellerHome({ scrollRef, searchRef, browseRef }: SellerHomeProps) {
  const dashboard = useSellerHomeDashboard();
  const { profile, revenue, weekly } = dashboard;

  // Only the very first paint waits for the persisted view; later refreshes
  // and view switches happen in place without a full-screen loader.
  if (!dashboard.isViewReady) {
    return (
      <SafeAreaView className="flex-1" style={{ backgroundColor: colors.canvas }} edges={["top"]}>
        <StatusBar barStyle="dark-content" />
        <FullScreenLoader />
      </SafeAreaView>
    );
  }

  const sellingReady = isSellerOnboardingComplete(profile);

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: colors.canvas }} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <RefreshScrollView ref={scrollRef} refreshing={dashboard.refreshing} onRefresh={dashboard.onRefresh}>
        <HomeGreetingHeader
          name={dashboard.firstName}
          avatarUrl={dashboard.avatarUrl}
          unreadCount={dashboard.unreadCount}
        />

        <View ref={searchRef} collapsable={false}>
          <HomeExploreSearchBar />
        </View>

        {!sellingReady && <SellerSetupBanner />}

        {/* Only surface the public storefront link once selling is set up. */}
        {profile?.store_username && sellingReady && (
          <StorefrontCard
            storeUsername={profile.store_username}
            storeName={profile.name || profile.store_username}
          />
        )}

        <RevenueOverview
          pendingAmount={revenue?.pendingAmount || 0}
          confirmedAmount={revenue?.confirmedAmount || 0}
          withdrawnAmount={revenue?.withdrawnAmount || 0}
        />

        <WeeklyPerformanceCard
          data={weekly.data}
          labels={weekly.labels}
          highlightIndex={weekly.highlightIndex}
          growthPercent={weekly.growthPercent}
        />

        <HomeRecentOrders orders={dashboard.recentOrders} />

        <View ref={browseRef} collapsable={false}>
          <HomeBrowseSection />
        </View>
      </RefreshScrollView>
    </SafeAreaView>
  );
}
