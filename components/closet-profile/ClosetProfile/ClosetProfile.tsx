import {
  UnderlineTabs,
  UndoSnackbar,
  WorkInProgressCard,
  type UnderlineTab,
} from "@/components/_atomic/molecules";
import { GuestGate } from "@/components/guest/GuestGate";
import { CLOSET_TAB_BAR_HEIGHT } from "@/components/navigation/ClosetTabBar";
import { colors } from "@/constants/tokens";
import { useAuth } from "@/contexts/AuthContext";
import { useTourAnchor } from "@/contexts/TourContext";
import { useClosetProfile } from "@/hooks/useClosetProfile";
import { useInfluencerEnabled } from "@/hooks/useIsClosetLayout";
import { useMyReels } from "@/hooks/useMyReels";
import { useReelPicker } from "@/hooks/useReelPicker";
import { useOpenExplore } from "@/hooks/useOpenExplore";
import { creatorParams, Events, track } from "@/lib/analytics/events";
import { FeatureFlags, useFeatureFlag } from "@/lib/feature-flags";
import { ordersBadgeHref } from "@/lib/home-feed";
import { isSellerOnboardingComplete } from "@/lib/onboarding";
import { storeHostFor, storeUrlFor } from "@/lib/open-store";
import { useAppSelector } from "@/store/hooks";
import { isTaggable } from "@/lib/listing-status";
import { useProfileCompletion } from "@/hooks/useProfileCompletion";
import { useSavedListings } from "@/hooks/useSavedListings";
import { useSavedProducts } from "@/hooks/useSavedProducts";
import { useSavedTab } from "@/hooks/useSavedTab";
import { useShareProfile } from "@/hooks/useShareProfile";
import { getProfileImageUrl } from "@/lib/storage-helpers";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { RefreshControl, ScrollView, StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { ListingsTab } from "../ListingsTab";
import { ProfileHeader } from "../ProfileHeader";
import { ReelPickerSheets } from "@/components/reel-create";
import { CreateSheet } from "@/components/store-create";
import { ReelsTab } from "../ReelsTab";
import { SavedSortSheet } from "../SavedSortSheet";
import { SavedTab } from "../SavedTab";
import { profileRoleLabel } from "@/lib/profile-role";

type ProfileTab = "listings" | "reels" | "saved";

const TABS: UnderlineTab<ProfileTab>[] = [
  { value: "listings", label: "Listings", icon: "grid" },
  { value: "reels", label: "Reels", icon: "reels" },
  { value: "saved", label: "Saved", icon: "heart" },
];

/**
 * Closet profile — the "Profile" tab for closet accounts (Flow 01 E–E3). A
 * social profile, not a menu: header and stats, then Listings / Reels / Saved
 * with the tab row pinned while the grid scrolls. Utilities live in Settings.
 */
export function ClosetProfile() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isGuest } = useAuth();
  const [tab, setTab] = useState<ProfileTab>("listings");
  const data = useClosetProfile();
  const influencerEnabled = useInfluencerEnabled();
  const hearts = useSavedProducts();
  const saved = useSavedListings(hearts.savedIds, hearts.ready, tab === "saved");
  const savedTab = useSavedTab(hearts.toggleSave);
  const share = useShareProfile();
  const openExplore = useOpenExplore();
  const { completion, openEditProfile } = useProfileCompletion();
  const reelsEnabled = useFeatureFlag(FeatureFlags.REELS);
  const myReels = useMyReels(reelsEnabled);
  // "New reel" opens the gallery from here; the posting screen is pushed only
  // once a video has passed, so the picker never stacks on an empty modal.
  const reelPicker = useReelPicker();
  const [createOpen, setCreateOpen] = useState(false);
  const createAnchor = useTourAnchor("profile_create");
  const linkAnchor = useTourAnchor("profile_link");
  // The public page only exists once seller setup is done (same rule as Share closet).
  const account = useAppSelector((state) => state.profile.profile);
  const username = account?.store_username;
  const link =
    username && account && isSellerOnboardingComplete(account)
      ? { displayUrl: storeHostFor(username), url: storeUrlFor(username) }
      : null;

  if (isGuest) {
    return (
      <GuestGate
        title="Sign in to see your profile"
        description="Your closet lives here — the pieces you list, the finds you save and the orders you place."
        returnTo="/(tabs)/profile"
        tabBar
      />
    );
  }

  const tabBarClearance = CLOSET_TAB_BAR_HEIGHT + insets.bottom;
  const hasTaggable = data.listings.some(isTaggable);
  const addItem = () => router.push("/(tabs)/product" as never);
  // With reels off there's one thing to create, so "List item" skips the sheet.
  const openCreate = reelsEnabled ? () => setCreateOpen(true) : addItem;
  const refresh = () => {
    data.refresh();
    if (tab === "saved") {
      hearts.reload();
      saved.refresh();
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <ScrollView
        stickyHeaderIndices={[1]}
        contentContainerStyle={{ paddingBottom: tabBarClearance + 24 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={data.refreshing || saved.refreshing} onRefresh={refresh} tintColor={colors.ink} />
        }
      >
        <ProfileHeader
          name={data.profile?.name ?? ""}
          handle={data.profile?.store_username}
          roleLabel={profileRoleLabel("closet", influencerEnabled && data.profile?.is_influencer)}
          shareLabel="Share closet"
          avatarUri={data.profile?.profile_image ? getProfileImageUrl(data.profile.profile_image) : null}
          bio={data.profile?.bio}
          city={data.profile?.seller_data?.district}
          stats={data.stats}
          completion={completion}
          onOpenSettings={() => router.push("/settings" as never)}
          onCreate={openCreate}
          onOpenOrders={() => router.push(ordersBadgeHref(data.ordersBadge) as never)}
          ordersBadge={data.ordersBadge}
          onEditProfile={openEditProfile}
          onShare={share}
          link={link}
          onLinkCopied={() => track(Events.STORE_LINK_COPIED, { ...creatorParams(), share_channel: "copy_link" })}
          createRef={createAnchor}
          linkRef={linkAnchor}
          onPressSold={() => router.push({ pathname: "/(tabs)/earnings", params: { tab: "sales" } } as never)}
          onPressFollowers={() => router.push(`/follows/${data.profile?.id}?kind=followers` as never)}
          onPressFollowing={() => router.push(`/follows/${data.profile?.id}?kind=following` as never)}
        />

        <View style={styles.tabs}>
          <UnderlineTabs tabs={TABS} value={tab} onChange={setTab} fill />
        </View>

        {tab === "listings" ? (
          <ListingsTab
            listings={data.listings}
            saveCounts={data.saveCounts}
            loading={data.loading}
            onAddItem={addItem}
            onPressListing={(product) => router.push(`/product/${product.id}` as never)}
          />
        ) : tab === "reels" ? (
          reelsEnabled ? (
            <ReelsTab
              reels={myReels.reels}
              loading={myReels.loading}
              canPost
              hasListings={hasTaggable}
              newReelBar={false}
              onNewReel={reelPicker.pick}
              onAddItem={addItem}
              // Stays in this closet's reels, like Instagram — and keeps
              // scrolling into the wider feed once they run out.
              onPressReel={(reel) => router.push(`/reel/${reel.id}?source=mine` as never)}
              onOpenDetails={(reel) => router.push(`/reel/${reel.id}/details` as never)}
            />
          ) : (
            <View style={styles.reels}>
              <WorkInProgressCard
                icon="plus"
                title="Reels are on the way"
                description="Soon you'll film your pieces, tag them, and sell straight from the video."
              />
            </View>
          )
        ) : (
          <SavedTab
            products={saved.products}
            loading={saved.loading}
            filter={savedTab.filter}
            onFilter={savedTab.setFilter}
            sort={savedTab.sort}
            onOpenSort={savedTab.openSort}
            onRemove={savedTab.remove}
            onPressProduct={(product) => router.push(`/product/${product.id}` as never)}
            onSeeSimilar={(product) => openExplore(product.category)}
          />
        )}
      </ScrollView>

      {tab === "saved" && savedTab.removed ? (
        <UndoSnackbar
          key={savedTab.removed.at}
          message={`Removed "${savedTab.removed.title}"`}
          onAction={savedTab.undo}
          bottom={tabBarClearance + 12}
        />
      ) : null}

      <CreateSheet
        visible={createOpen}
        onClose={() => setCreateOpen(false)}
        noun="item"
        canPostReel={hasTaggable}
        onListProduct={() => {
          setCreateOpen(false);
          addItem();
        }}
        onPostReel={() => {
          setCreateOpen(false);
          // With nothing to tag, the picker explains instead of opening.
          void reelPicker.pick();
        }}
      />

      <ReelPickerSheets
        permissionDenied={reelPicker.permissionDenied}
        onDismissPermission={reelPicker.dismissPermission}
        rejection={reelPicker.rejection}
        rejectedDurationMs={reelPicker.rejectedDurationMs}
        onDismissRejection={reelPicker.dismissRejection}
        noItems={reelPicker.noItems}
        onDismissNoItems={reelPicker.dismissNoItems}
        onPickAgain={reelPicker.pick}
      />

      <SavedSortSheet
        visible={savedTab.sortOpen}
        sort={savedTab.sort}
        onSelect={savedTab.setSort}
        onClose={savedTab.closeSort}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Flow 01 sits on white; the rest of the app uses canvas.
  screen: { flex: 1, backgroundColor: colors.white },
  // Pinned under the status bar while the grid scrolls, so it needs a ground.
  tabs: { backgroundColor: colors.white },
  reels: { paddingTop: 20 },
});
