import {
  BackTopBar,
  CircleIconButton,
  EmptyState,
  OutlinePillButton,
  ReelGridCard,
  SelectableChip,
} from "@/components/_atomic/molecules";
import { InfoBox } from "@/components/atoms/InfoBox";
import { SkeletonLoader } from "@/components/atoms/SkeletonLoader";
import { ProfileProductGrid } from "@/components/closet-profile";
import { ReelPickerSheets } from "@/components/reel-create";
import { colors, radius, spacing } from "@/constants/tokens";
import { useReelStudio } from "@/hooks/useReelStudio";
import { useRouter } from "expo-router";
import React from "react";
import { RefreshControl, ScrollView, StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { StudioHero } from "../StudioHero";
import { TopReelRow } from "../TopReelRow";

/**
 * Reel studio: every reel you've posted, what it earned in attention and item
 * taps, and the way to post another. Opened from the Reels tab, the Create
 * tab's rail, Store Home and Settings.
 */
export function ReelStudioScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const studio = useReelStudio();
  const { picker, stats } = studio;
  const topReel = stats?.topReelId ? studio.reels.find((reel) => reel.id === stats.topReelId) : undefined;
  // With nothing to tag, the picker explains instead of opening.
  const newReel = () => picker.pick();

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <BackTopBar
        title="Reel studio"
        onBack={() => router.back()}
        right={<CircleIconButton icon="plus" accessibilityLabel="New reel" onPress={newReel} />}
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.lg }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={studio.refreshing} onRefresh={studio.refresh} tintColor={colors.ink} />}
      >
        {studio.failed ? (
          <InfoBox type="error" message="Your reels couldn't load. Pull down to try again." style={styles.error} />
        ) : null}

        {studio.loading ? (
          <View style={styles.skeletons}>
            <SkeletonLoader width="100%" height={196} borderRadius={radius.card} />
            <SkeletonLoader width="100%" height={82} borderRadius={radius.card} />
          </View>
        ) : (
          <>
            {stats ? (
              <View style={styles.gutter}>
                <StudioHero stats={stats} />
              </View>
            ) : null}

            {topReel ? (
              <View style={[styles.gutter, styles.top]}>
                <TopReelRow reel={topReel} onPress={() => router.push(`/reel/${topReel.id}/details` as never)} />
              </View>
            ) : null}

            {studio.chips.length > 1 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                {studio.chips.map((chip) => (
                  <SelectableChip
                    key={chip.value}
                    size="sm"
                    label={chip.label}
                    count={chip.count}
                    selected={chip.value === studio.filter}
                    onPress={() => studio.setFilter(chip.value)}
                  />
                ))}
              </ScrollView>
            ) : null}

            {studio.reels.length === 0 ? (
              <View style={styles.empty}>
                <EmptyState
                  icon="video"
                  title="No reels yet"
                  description="Photos show the item. A reel shows the drape, the wash and the wear."
                />
                <OutlinePillButton label="Post your first reel" icon="plus" onPress={newReel} style={styles.cta} />
              </View>
            ) : (
              <ProfileProductGrid
                items={studio.visible}
                loading={false}
                empty={{ icon: "video", title: "Nothing here", description: "No reels in this state." }}
                renderCard={(reel, width) => (
                  <ReelGridCard
                    width={width}
                    thumbnailUri={reel.thumbnailUrl}
                    views={reel.viewCount}
                    price={reel.products[0]?.price}
                    durationMs={reel.durationMs}
                    state={reel.state}
                    onPress={() => router.push(`/reel/${reel.id}/details` as never)}
                    onLongPress={() => router.push(`/reel/${reel.id}?source=mine` as never)}
                  />
                )}
              />
            )}

            {studio.hasMore && studio.filter === "all" ? (
              <View style={styles.more}>
                <OutlinePillButton
                  label={studio.loadingMore ? "Loading…" : "Show more"}
                  onPress={studio.loadMore}
                  style={styles.cta}
                />
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      <ReelPickerSheets
        permissionDenied={picker.permissionDenied}
        onDismissPermission={picker.dismissPermission}
        rejection={picker.rejection}
        rejectedDurationMs={picker.rejectedDurationMs}
        onDismissRejection={picker.dismissRejection}
        noItems={picker.noItems}
        onDismissNoItems={picker.dismissNoItems}
        onPickAgain={picker.pick}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Flow 01 sits on white; the rest of the app uses canvas.
  screen: { flex: 1, backgroundColor: colors.white },
  content: { flexGrow: 1, paddingTop: spacing.md },
  error: { marginHorizontal: spacing.gutter, marginBottom: spacing.md },
  skeletons: { gap: 12, paddingHorizontal: spacing.gutter },
  gutter: { paddingHorizontal: spacing.gutter },
  top: { paddingTop: spacing.md },
  chips: { gap: spacing.sm, paddingTop: spacing.lg, paddingHorizontal: spacing.gutter },
  empty: { flexGrow: 1, gap: spacing.md, justifyContent: "center", paddingVertical: spacing.xxl },
  cta: { alignSelf: "center" },
  more: { paddingTop: spacing.md },
});
