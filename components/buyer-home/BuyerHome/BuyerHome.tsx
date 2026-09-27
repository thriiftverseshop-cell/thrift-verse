import { EarningsCard, SearchPill } from "@/components/_atomic/molecules";
import { RefreshScrollView } from "@/components/atoms/RefreshScrollView";
import { AuthPromptModal } from "@/components/guest/AuthPromptModal";
import { CLOSET_TAB_BAR_HEIGHT } from "@/components/navigation/ClosetTabBar";
import { ShoppingPicksSheet } from "@/components/shopping-picks";
import { Typography } from "@/components/ui/Typography";
import { colors, spacing } from "@/constants/tokens";
import { useBuyerHomeActions } from "@/hooks/useBuyerHomeActions";
import { useAskShoppingPicks } from "@/hooks/useAskShoppingPicks";
import { useBuyerHomeData } from "@/hooks/useBuyerHomeData";
import { SAVE_AUTH_PROMPT, useSavedProducts } from "@/hooks/useSavedProducts";
import { formatRupees } from "@/lib/format-currency";
import React from "react";
import { StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { HomeCategories } from "../HomeCategories";
import { HomeHeader } from "../HomeHeader";
import { HomePromoBanner } from "../HomePromoBanner";
import { ProductGridSection } from "../ProductGridSection";
import { ProductRailSection } from "../ProductRailSection";
import { ReelsRailSection } from "../ReelsRailSection";
import { ViewModeSheet } from "../ViewModeSheet";
import type { BuyerHomeProps } from "./BuyerHome.types";

/**
 * Buyer Home (closet accounts, guests, and store accounts in Buyer view) —
 * Flow 01 screen A, top to bottom.
 * Data lives in useBuyerHomeData, navigation in useBuyerHomeActions; this
 * file only lays the sections out.
 */
export function BuyerHome({ scrollRef, searchRef, browseRef }: BuyerHomeProps) {
  const insets = useSafeAreaInsets();
  const home = useBuyerHomeData();
  const actions = useBuyerHomeActions();
  const hearts = useSavedProducts();
  const { freshDrops, pickedForYou, trendingNearYou } = home.sections;
  const seeAll = () => actions.openExplore();
  useAskShoppingPicks(home.userId, home.picks.shouldAsk, actions.askPicks);

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <RefreshScrollView
        ref={scrollRef}
        refreshing={home.refreshing}
        onRefresh={home.onRefresh}
        contentContainerStyle={{ paddingBottom: CLOSET_TAB_BAR_HEIGHT + insets.bottom + 32 }}
      >
        <HomeHeader
          firstName={home.firstName}
          avatarUrl={home.avatarUrl}
          profileCompletion={home.profileCompletion}
          coins={home.coins}
          hasOrderInTransit={home.hasOrderInTransit}
          hasUnreadNotifications={home.hasUnreadNotifications}
          onPressCoins={actions.openCoins}
          onPressOrders={actions.openOrders}
          onPressNotifications={actions.openNotifications}
          onPressSwitchView={actions.canSwitchView ? actions.openViewSheet : undefined}
          onPressAvatar={actions.openAvatar}
        />

        <View ref={searchRef} collapsable={false}>
          <SearchPill placeholder="Search clothes, stores…" onPress={seeAll} />
        </View>

        <HomeCategories onSelect={(category) => actions.openExplore(category)} />

        {home.earnings ? (
          <View style={styles.earnings}>
            <EarningsCard
              available={formatRupees(Math.floor(home.earnings.available))}
              pending={home.earnings.pending > 0 ? formatRupees(Math.floor(home.earnings.pending)) : undefined}
              onPress={actions.openEarnings}
            />
          </View>
        ) : null}

        <HomePromoBanner
          campaign={home.campaign}
          coins={home.coins}
          ads={home.ads}
          imageUris={home.promoImageUris}
          onShop={seeAll}
          onCoins={actions.openCoins}
          adPress={actions.adPress}
        />

        <ProductRailSection
          title="Fresh drops"
          actionLabel="Only 1 of each · See all"
          onAction={seeAll}
          products={freshDrops}
          loading={home.loading}
          onPressProduct={actions.openProduct}
        />

        <View ref={browseRef} collapsable={false}>
          <ProductGridSection
            title="Picked for you"
            detail={home.picks.label ?? "Choose"}
            onPressDetail={actions.openPicks}
            actionLabel="See all"
            onAction={() => actions.seeAllPicks(home.picks.active ? home.picks.value : null)}
            products={pickedForYou}
            loading={home.loading}
            onPressProduct={actions.openProduct}
            isSaved={hearts.isSaved}
            onToggleSave={hearts.toggleSave}
          />
        </View>

        <ProductRailSection
          title="Trending near you"
          actionLabel={home.district ? `${home.district} · See all` : "See all"}
          onAction={seeAll}
          products={trendingNearYou}
          loading={home.loading}
          onPressProduct={actions.openProduct}
        />

        <ReelsRailSection
          title="From Reels"
          actionLabel="Watch & shop"
          onAction={actions.openReels}
          reels={home.reels}
          loading={home.loading}
          onPressReel={actions.openReel}
        />

        {home.isEmpty ? (
          <View style={styles.empty}>
            <Typography variation="h3">Nothing listed yet</Typography>
            <Typography variation="body-sm" style={styles.emptyText}>
              New finds show up here as soon as closets list them. Pull down to refresh.
            </Typography>
          </View>
        ) : null}
      </RefreshScrollView>

      {actions.picksSheet ? (
        <ShoppingPicksSheet first={actions.picksSheet === "first"} onClose={actions.closePicks} />
      ) : null}

      {actions.canSwitchView ? (
        <ViewModeSheet
          visible={actions.viewSheetOpen}
          current="buyer"
          onSelect={actions.switchHomeMode}
          onClose={actions.closeViewSheet}
        />
      ) : null}

      <AuthPromptModal
        visible={actions.authPrompt !== null}
        title={actions.authPrompt?.title ?? "Good to see you"}
        description={actions.authPrompt?.description ?? "Sign in to save finds, follow closets, and check out faster."}
        returnTo={actions.authPrompt?.returnTo}
        onClose={actions.closeAuthPrompt}
      />

      <AuthPromptModal
        visible={hearts.savePromptOpen}
        {...SAVE_AUTH_PROMPT}
        returnTo="/(tabs)/home"
        onClose={hearts.closeSavePrompt}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Flow 01 Home sits on white; the rest of the app uses canvas.
  screen: { flex: 1, backgroundColor: colors.white },
  earnings: { marginTop: spacing.md },
  empty: { alignItems: "center", gap: 6, paddingTop: 40, paddingHorizontal: spacing.lg },
  emptyText: { textAlign: "center", color: colors.inkSoft },
});
