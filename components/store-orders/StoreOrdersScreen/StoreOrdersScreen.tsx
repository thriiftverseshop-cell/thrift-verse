import { CircleIconButton, TabTitleBar } from "@/components/_atomic/molecules";
import { InfoBox } from "@/components/atoms/InfoBox";
import { useStoreTabBarClearance } from "@/components/navigation/StoreTabBar";
import { OffersEntryRow } from "@/components/price-offers";
import { colors, spacing } from "@/constants/tokens";
import { useMakeOfferEnabled, useOffersAwaitingMe } from "@/hooks/usePriceOffers";
import { useStoreOrders } from "@/hooks/useStoreOrders";
import { useTourTarget } from "@/hooks/useTourTarget";
import { useAppSelector } from "@/store/hooks";
import { useRouter } from "expo-router";
import React from "react";
import { Linking, RefreshControl, ScrollView, StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StoreOrderFilters } from "../StoreOrderFilters";
import { StoreOrderList } from "../StoreOrderList";

/**
 * Store Orders (Seller view): status chips with counts, then the orders under
 * the chosen status — in progress as cards, finished as rows. Opening one goes
 * to the order screen (Send to NCM, tracking, refunds). Data lives in
 * useStoreOrders. With Make an offer on, a row above the chips opens Offers.
 */
export function StoreOrdersScreen() {
  const router = useRouter();
  const orders = useStoreOrders();
  const hasUnread = useAppSelector((state) => state.notifications.unreadCount) > 0;
  const bottomPadding = useStoreTabBarClearance();
  const listRef = useTourTarget("orders_list", !orders.loading);
  const offersOn = useMakeOfferEnabled();
  const offersWaiting = useOffersAwaitingMe().asSeller;

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <TabTitleBar
        title="Orders"
        actions={
          <>
            {__DEV__ ? (
              <CircleIconButton
                icon="plus"
                onPress={() => router.push("/order/custom-order" as never)}
                accessibilityLabel="Create custom order"
              />
            ) : null}
            <CircleIconButton
              icon="bell"
              showDot={hasUnread}
              onPress={() => router.push("/notifications" as never)}
              accessibilityLabel={hasUnread ? "Notifications, unread" : "Notifications"}
            />
          </>
        }
      />
      {offersOn ? <OffersEntryRow waiting={offersWaiting} onPress={() => router.push("/offers" as never)} /> : null}
      <StoreOrderFilters value={orders.filter} counts={orders.counts} onChange={orders.setFilter} />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={orders.refreshing} onRefresh={orders.refresh} tintColor={colors.ink} />}
      >
        {orders.failed ? (
          <InfoBox type="error" message="Some orders couldn't load. Pull down to try again." style={styles.error} />
        ) : null}
        <View ref={listRef} collapsable={false} style={styles.list}>
          <StoreOrderList
            ongoing={orders.ongoing}
            finished={orders.finished}
            filter={orders.filter}
            hasNoOrders={orders.hasNoOrders}
            loading={orders.loading}
            onOpenOrder={(order) => router.push(`/order/${order.id}` as never)}
            onCallBuyer={(phone) => Linking.openURL(`tel:${phone}`).catch(() => {})}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Flow 01 sits on white; the rest of the app uses canvas.
  screen: { flex: 1, backgroundColor: colors.white },
  content: { flexGrow: 1 },
  list: { flexGrow: 1 },
  error: { marginHorizontal: spacing.gutter, marginTop: spacing.md },
});
