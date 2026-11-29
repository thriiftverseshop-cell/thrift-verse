import { BackTopBar, EmptyState, SegmentedTabs, type SegmentedTab } from "@/components/_atomic/molecules";
import { InfoBox } from "@/components/atoms/InfoBox";
import { SkeletonLoader } from "@/components/atoms/SkeletonLoader";
import { GuestGate } from "@/components/guest/GuestGate";
import { Typography } from "@/components/ui/Typography";
import { colors, radius, spacing } from "@/constants/tokens";
import { useAuth } from "@/contexts/AuthContext";
import { useBuyerRequests, type BuyerRequestsTab } from "@/hooks/useBuyerRequests";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { BuyerRequestCard } from "../BuyerRequestCard";
import { MyResponseRow } from "../MyResponseRow";

/**
 * Buyer requests: shoppers who couldn't find an item, newest-and-most-urgent
 * first, and the responses you've sent. Tap a request to see it and offer your
 * listings. Buyers' contact details never appear here — Thriftverse checks each
 * response and passes it on.
 */
export function BuyerRequestsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isGuest } = useAuth();
  const { tab, setTab, board, mine, withdraw } = useBuyerRequests();
  const [withdrawingId, setWithdrawingId] = useState<string | null>(null);

  if (isGuest) {
    return (
      <GuestGate
        title="Sign in to see what shoppers want"
        description="Shoppers post what they can't find. Sign in to offer your listings."
        icon="search"
        onBack={() => router.back()}
        returnTo="/buyer-requests"
      />
    );
  }

  const tabs: SegmentedTab<BuyerRequestsTab>[] = [
    { value: "open", label: "Looking for?", count: board.loading ? undefined : board.count },
    { value: "mine", label: "My responses", count: mine.loading ? undefined : mine.items.length },
  ];

  const openRequest = (id: string) => router.push(`/buyer-requests/${id}` as never);

  const skeletons = (
    <View style={styles.skeletons}>
      <SkeletonLoader width="100%" height={132} borderRadius={radius.card} />
      <SkeletonLoader width="100%" height={132} borderRadius={radius.card} />
      <SkeletonLoader width="100%" height={132} borderRadius={radius.card} />
    </View>
  );

  const contentStyle = [styles.content, { paddingBottom: insets.bottom + spacing.lg }];

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <BackTopBar title="Looking for?" onBack={() => router.back()} />

      <View style={styles.tabs}>
        <SegmentedTabs tabs={tabs} value={tab} onChange={setTab} accessibilityLabel="Looking for or my responses" />
      </View>

      {tab === "open" ? (
        board.loading ? (
          skeletons
        ) : (
          <FlatList
            data={board.items}
            keyExtractor={(request) => request.id}
            renderItem={({ item }) => <BuyerRequestCard request={item} onPress={() => openRequest(item.id)} />}
            ItemSeparatorComponent={Gap}
            contentContainerStyle={contentStyle}
            showsVerticalScrollIndicator={false}
            onEndReached={board.loadMore}
            onEndReachedThreshold={0.4}
            refreshControl={<RefreshControl refreshing={board.refreshing} onRefresh={board.refresh} tintColor={colors.ink} />}
            ListHeaderComponent={
              board.items.length > 0 ? (
                // caption = 12/16
                <Typography variation="caption" style={styles.intro}>
                  Buyers couldn&apos;t find these. Offer a listing and we&apos;ll check it before it reaches them.
                </Typography>
              ) : null
            }
            ListEmptyComponent={
              <EmptyState
                icon="search"
                title="Nothing here right now"
                description="New posts from shoppers show up here. Check back soon."
              />
            }
            ListFooterComponent={board.loadingMore ? <ActivityIndicator style={styles.spinner} color={colors.ink} /> : null}
          />
        )
      ) : mine.loading ? (
        skeletons
      ) : (
        <FlatList
          data={mine.items}
          keyExtractor={(response) => response.id}
          renderItem={({ item }) => (
            <MyResponseRow
              response={item}
              withdrawing={withdrawingId === item.id}
              onPress={() => openRequest(item.request_id)}
              onWithdraw={async () => {
                setWithdrawingId(item.id);
                await withdraw(item.id);
                setWithdrawingId(null);
              }}
            />
          )}
          ItemSeparatorComponent={Gap}
          contentContainerStyle={contentStyle}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={mine.refreshing} onRefresh={mine.refresh} tintColor={colors.ink} />}
          ListHeaderComponent={
            mine.failed ? (
              <InfoBox type="error" message="Couldn't load your responses. Pull down to try again." style={styles.error} />
            ) : null
          }
          ListEmptyComponent={
            <EmptyState
              icon="send"
              title="No responses yet"
              description="Open a post and offer a listing. You'll follow it here."
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

function Gap() {
  return <View style={styles.gap} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  tabs: { paddingHorizontal: spacing.gutter, paddingBottom: spacing.sm },
  content: { flexGrow: 1, paddingHorizontal: spacing.gutter, paddingTop: spacing.sm },
  skeletons: { gap: 12, paddingTop: spacing.sm, paddingHorizontal: spacing.gutter },
  gap: { height: 12 },
  intro: { color: colors.inkFaint, paddingBottom: spacing.md },
  spinner: { paddingVertical: spacing.md },
  error: { marginBottom: spacing.md },
});
