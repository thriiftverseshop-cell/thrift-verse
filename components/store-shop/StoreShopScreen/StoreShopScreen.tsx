import { CircleIconButton, SegmentedTabs, TabTitleBar } from "@/components/_atomic/molecules";
import { InfoBox } from "@/components/atoms/InfoBox";
import { useStoreTabBarClearance } from "@/components/navigation/StoreTabBar";
import { colors, spacing } from "@/constants/tokens";
import { useStoreShop } from "@/hooks/useStoreShop";
import { useAppSelector } from "@/store/hooks";
import { useRouter } from "expo-router";
import React from "react";
import { RefreshControl, ScrollView, StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ShopProducts } from "../ShopProducts";
import { ShopReels } from "../ShopReels";
import { shopSegments } from "../shopModels";

/**
 * My Shop (Seller view) — everything the store publishes, in one tab. Products
 * and reels are both inventory a seller makes and then has to manage, so they
 * share a screen and a segment control rather than sitting two taps apart.
 *
 * Nothing here creates: the bar's "+" is the only door in, and what it makes
 * lands on whichever segment it belongs to. Data lives in useStoreShop.
 */
export function StoreShopScreen() {
  const router = useRouter();
  const shop = useStoreShop();
  const hasUnread = useAppSelector((state) => state.notifications.unreadCount) > 0;
  const bottomPadding = useStoreTabBarClearance();
  const segments = shopSegments(shop.productCount, shop.reelCount, shop.reelsEnabled);

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <TabTitleBar
        title="My Shop"
        actions={
          <CircleIconButton
            icon="bell"
            showDot={hasUnread}
            onPress={() => router.push("/notifications" as never)}
            accessibilityLabel={hasUnread ? "Notifications, unread" : "Notifications"}
          />
        }
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={shop.refreshing} onRefresh={shop.refresh} tintColor={colors.ink} />}
      >
        {segments.length > 1 ? (
          <View style={styles.segments}>
            <SegmentedTabs
              tabs={segments}
              value={shop.segment}
              onChange={shop.setSegment}
              accessibilityLabel="Products or reels"
            />
          </View>
        ) : null}

        {shop.failed ? (
          <InfoBox type="error" message="Your products couldn't load. Pull down to try again." style={styles.error} />
        ) : null}

        {shop.segment === "reels" ? (
          <ShopReels onAddItem={() => router.navigate("/(tabs)/product" as never)} />
        ) : (
          <ShopProducts
            products={shop.products}
            counts={shop.counts}
            status={shop.status}
            onStatusChange={shop.setStatus}
            query={shop.query}
            onQueryChange={shop.setQuery}
            loading={shop.loading}
            hasAnyProduct={shop.hasAnyProduct}
            onPressProduct={(product) => router.push(`/product/${product.id}` as never)}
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
  segments: { paddingTop: 12, paddingHorizontal: spacing.gutter },
  error: { marginHorizontal: spacing.gutter, marginTop: spacing.md },
});
