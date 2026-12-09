import { LineIcon } from "@/components/_atomic/atoms";
import { useStoreTabBarClearance } from "@/components/navigation/StoreTabBar";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, iconSizes, radius, spacing } from "@/constants/tokens";
import { useShareProfile } from "@/hooks/useShareProfile";
import { useStoreProfile } from "@/hooks/useStoreProfile";
import { useRouter } from "expo-router";
import React from "react";
import { Pressable, RefreshControl, ScrollView, StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StoreIdentity } from "../StoreIdentity";
import { StoreMoneyTiles } from "../StoreMoneyTiles";

/**
 * Store Profile (Seller view) — the store as buyers meet it, and nothing else.
 * Since My Shop took the products and reels, this screen does one job: photo,
 * name, handle, bio, the counts, and the ways out of it — Earnings,
 * Performance, and the public profile exactly as buyers see it. Stores have no
 * Buyer view; that preview is as close as they get. The calmest screen on the
 * seller side, on purpose.
 *
 * Data lives in useStoreProfile.
 */
export function StoreProfile() {
  const router = useRouter();
  const store = useStoreProfile();
  const share = useShareProfile();
  const bottomPadding = useStoreTabBarClearance();
  const go = (href: string) => () => router.push(href as never);

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={store.refreshing} onRefresh={store.refresh} tintColor={colors.ink} />}
      >
        <StoreIdentity
          name={store.name}
          handle={store.handle}
          roleLabel={store.roleLabel}
          bio={store.bio}
          avatarUri={store.avatarUri}
          isFounder={store.isFounder}
          isVerified={store.isVerified}
          stats={store.stats}
          hasUnreadNotifications={store.hasUnreadNotifications}
          onOpenNotifications={go("/notifications")}
          onOpenSettings={go("/settings")}
          onOpenShop={() => router.navigate("/(tabs)/shop" as never)}
          onOpenFollowers={go(`/follows/${store.userId}?kind=followers`)}
          onOpenFollowing={go(`/follows/${store.userId}?kind=following`)}
          onEditProfile={go("/settings/edit-profile")}
          onShare={share}
        />

        <StoreMoneyTiles
          balance={store.balance}
          weekDelta={store.weekDelta}
          onOpenEarnings={() => router.navigate("/(tabs)/earnings" as never)}
          onOpenPerformance={go("/performance")}
        />

        <Pressable
          onPress={go(`/store/${store.userId}`)}
          accessibilityRole="button"
          accessibilityLabel="View your public profile"
          accessibilityHint="Shows your store the way buyers see it"
        >
          {({ pressed }) => (
            <View style={[styles.switchRow, pressed && styles.switchPressed]}>
              <LineIcon name="eye" size={iconSizes.md} color={colors.caramel} strokeWidth={1.9} />
              {/* body-sm = 15/21 */}
              <Typography variation="body-sm" style={styles.switchLabel}>
                View as buyers see it
              </Typography>
              <LineIcon name="chevron-right" size={iconSizes.sm} color={colors.caramel} strokeWidth={2} />
            </View>
          )}
        </Pressable>

        {/* caption = 12/16 */}
        <Typography variation="caption" style={styles.footnote}>
          Your products and reels live in My Shop — this page is how buyers meet you.
        </Typography>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Flow 01 sits on white; the rest of the app uses canvas.
  screen: { flex: 1, backgroundColor: colors.white },
  content: { flexGrow: 1 },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 12,
    marginHorizontal: spacing.gutter,
    paddingVertical: 12,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.tanLine,
    backgroundColor: colors.tanWash,
  },
  switchPressed: { opacity: 0.85 },
  switchLabel: { flex: 1, fontFamily: fonts.bold, color: colors.caramel },
  footnote: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.section,
    color: colors.inkFaint,
    textAlign: "center",
  },
});
