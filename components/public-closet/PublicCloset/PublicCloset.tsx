import {
  BackTopBar,
  CircleIconButton,
  EmptyState,
  OutlinePillButton,
  ProductGridCard,
  ReelGridCard,
  UnderlineTabs,
  type UnderlineTab,
} from "@/components/_atomic/molecules";
import { FullScreenLoader } from "@/components/atoms/FullScreenLoader";
import { ProfileProductGrid } from "@/components/closet-profile/ProfileProductGrid";
import { AuthPromptModal } from "@/components/guest/AuthPromptModal";
import { colors, spacing } from "@/constants/tokens";
import { usePublicCloset } from "@/hooks/usePublicCloset";
import { FOLLOW_AUTH_PROMPT, FOLLOW_LIST_AUTH_PROMPT } from "@/hooks/useFollows";
import { SAVE_AUTH_PROMPT, useSavedProducts } from "@/hooks/useSavedProducts";
import { cardBrandName } from "@/lib/brands";
import { productImageUri } from "@/lib/home-feed";
import { listingStatus } from "@/lib/listing-status";
import { productDiscount } from "@/lib/product-discount";
import { getProfileImageUrl } from "@/lib/storage-helpers";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { RefreshControl, ScrollView, StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { PublicClosetHeader } from "../PublicClosetHeader";
import type { PublicClosetProps } from "./PublicCloset.types";

type ClosetTab = "listings" | "reels";

const TABS: UnderlineTab<ClosetTab>[] = [
  { value: "listings", label: "Listings", icon: "grid" },
  { value: "reels", label: "Reels", icon: "reels" },
];

/**
 * Someone else's closet (Flow 01) — the profile you land on from a product,
 * a reel or Explore. Same shape as your own Profile tab, minus everything
 * only the owner should see: no Saved tab, and no listings still in review.
 */
export function PublicCloset({ closetId }: PublicClosetProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const closet = usePublicCloset(closetId);
  const hearts = useSavedProducts();
  const [tab, setTab] = useState<ClosetTab>("listings");
  // Guests can see the counts but not the lists behind them.
  const [listPromptOpen, setListPromptOpen] = useState(false);
  const openList = (kind: "followers" | "following") => {
    if (!closet.isSignedIn) {
      setListPromptOpen(true);
      return;
    }
    router.push(`/follows/${closetId}?kind=${kind}` as never);
  };

  const title = closet.handle ? `@${closet.handle}` : "Closet";

  if (!closet.profile) {
    return (
      <SafeAreaView style={styles.screen} edges={["top"]}>
        <StatusBar barStyle="dark-content" />
        <BackTopBar title="Closet" onBack={() => router.back()} />
        {closet.loading ? (
          <FullScreenLoader />
        ) : (
          <View style={styles.state}>
            <EmptyState
              icon={closet.error === "not_found" ? "store" : "refresh"}
              title={closet.error === "not_found" ? "Closet not found" : "Couldn't load this closet"}
              description={
                closet.error === "not_found"
                  ? "It may have been closed or renamed."
                  : "Check your connection and try again."
              }
            />
            <OutlinePillButton
              label={closet.error === "not_found" ? "Go back" : "Try again"}
              onPress={closet.error === "not_found" ? () => router.back() : closet.retry}
              style={styles.stateAction}
            />
          </View>
        )}
      </SafeAreaView>
    );
  }

  const showTabs = closet.reelsEnabled;
  const showing: ClosetTab = showTabs ? tab : "listings";

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <BackTopBar
        title={title}
        onBack={() => router.back()}
        right={<CircleIconButton icon="share" onPress={closet.share} accessibilityLabel="Share closet" />}
      />

      <ScrollView
        stickyHeaderIndices={showTabs ? [1] : undefined}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={closet.refreshing}
            onRefresh={closet.refresh}
            tintColor={colors.ink}
          />
        }
      >
        <PublicClosetHeader
          name={closet.name}
          handle={closet.handle}
          roleLabel={closet.roleLabel}
          verified={closet.profile.is_verified}
          avatarUri={
            closet.profile.profile_image ? getProfileImageUrl(closet.profile.profile_image) : null
          }
          bio={closet.profile.bio}
          district={closet.district}
          stats={closet.stats}
          following={closet.following}
          followsYou={closet.followsYou}
          showFollow={!closet.isSelf}
          onToggleFollow={closet.toggleFollow}
          onPressFollowers={() => openList("followers")}
          onPressFollowing={() => openList("following")}
        />

        {showTabs ? (
          <View style={styles.tabs}>
            <UnderlineTabs tabs={TABS} value={tab} onChange={setTab} fill />
          </View>
        ) : (
          <View style={styles.spacer} />
        )}

        {showing === "listings" ? (
          <ProfileProductGrid
            items={closet.listings}
            loading={closet.loading}
            empty={
              closet.hiddenFromBuyers
                ? {
                    icon: "store",
                    title: "Not verified yet",
                    description: `${closet.name || "This store"}'s pieces show up here once the store is verified.`,
                  }
                : {
                    icon: "hanger",
                    title: "Nothing listed yet",
                    description: `${closet.name || "This closet"} hasn't put anything up for sale.`,
                  }
            }
            renderCard={(product, width) => {
              const status = listingStatus(product);
              return (
                <ProductGridCard
                  width={width}
                  title={product.title}
                  brand={cardBrandName(product)}
                  price={product.price}
                  discount={productDiscount(product.details, product.price)}
                  offerProduct={product}
                  imageUri={productImageUri(product)}
                  condition={product.condition}
                  status={status === "sold" ? "sold" : undefined}
                  saved={hearts.isSaved(product.id)}
                  // Sold pieces can't be bought, so there's nothing to save.
                  onToggleSave={status === "sold" ? undefined : () => hearts.toggleSave(product.id, product)}
                  onPress={() => router.push(`/product/${product.id}` as never)}
                />
              );
            }}
          />
        ) : (
          <ProfileProductGrid
            items={closet.reels}
            loading={closet.loading}
            empty={{
              icon: "video",
              title: "No reels yet",
              description: "When this closet posts a reel, it shows up here.",
            }}
            renderCard={(reel, width) => (
              <ReelGridCard
                width={width}
                thumbnailUri={reel.thumbnailUrl}
                views={reel.viewCount}
                price={reel.products[0]?.price}
                durationMs={reel.durationMs}
                onPress={() =>
                  router.push(`/reel/${reel.id}?source=user&userId=${closetId}` as never)
                }
              />
            )}
          />
        )}
      </ScrollView>

      <AuthPromptModal
        visible={hearts.savePromptOpen}
        {...SAVE_AUTH_PROMPT}
        returnTo={`/store/${closetId}`}
        onClose={hearts.closeSavePrompt}
      />

      <AuthPromptModal
        visible={closet.followPromptOpen}
        {...FOLLOW_AUTH_PROMPT}
        returnTo={`/store/${closetId}`}
        onClose={closet.closeFollowPrompt}
      />

      <AuthPromptModal
        visible={listPromptOpen}
        {...FOLLOW_LIST_AUTH_PROMPT}
        returnTo={`/store/${closetId}`}
        onClose={() => setListPromptOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Flow 01 sits on white; the rest of the app uses canvas.
  screen: { flex: 1, backgroundColor: colors.white },
  // Pinned under the header while the grid scrolls, so it needs a ground.
  tabs: { backgroundColor: colors.white },
  spacer: { height: spacing.sm },
  state: { flex: 1, justifyContent: "center", gap: spacing.md, paddingHorizontal: spacing.lg },
  stateAction: { alignSelf: "center", paddingHorizontal: 28 },
});
