import { ReelThumbCard, ReelThumbCardSkeleton, SectionHeader } from "@/components/_atomic/molecules";
import { spacing } from "@/constants/tokens";
import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import type { ReelsRailSectionProps } from "./ReelsRailSection.types";

const SKELETON_COUNT = 3;

/** Titled sideways rail of portrait reel thumbnails — Home's "From Reels". */
export function ReelsRailSection({
  title,
  actionLabel,
  onAction,
  reels,
  loading,
  onPressReel,
}: ReelsRailSectionProps) {
  if (!loading && reels.length === 0) return null;

  return (
    <View>
      <SectionHeader title={title} actionLabel={actionLabel} onAction={onAction} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
        {loading
          ? Array.from({ length: SKELETON_COUNT }, (_, i) => <ReelThumbCardSkeleton key={i} />)
          : reels.map((reel) => (
              <ReelThumbCard
                key={reel.id}
                thumbnailUri={reel.thumbnailUri}
                price={reel.price}
                onPress={() => onPressReel(reel)}
              />
            ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  rail: {
    gap: 12,
    paddingTop: 12,
    paddingHorizontal: spacing.gutter,
  },
});
