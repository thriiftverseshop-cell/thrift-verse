import { EmptyState, OutlinePillButton } from "@/components/_atomic/molecules";
import { SkeletonLoader } from "@/components/atoms/SkeletonLoader";
import { radius, spacing } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { OrderDetailStatesProps } from "./OrderDetailStates.types";

/** Order screen body while loading (card skeletons) or when the order can't be found. */
export function OrderDetailStates({ loading, onBack }: OrderDetailStatesProps) {
  if (loading) {
    return (
      <View style={styles.skeletons} accessibilityLabel="Loading order">
        <SkeletonLoader width="100%" height={172} borderRadius={radius.card} />
        <SkeletonLoader width="100%" height={96} borderRadius={radius.card} />
        <SkeletonLoader width="100%" height={150} borderRadius={radius.card} />
      </View>
    );
  }

  return (
    <View style={styles.missing}>
      <EmptyState icon="package" title="We couldn't find this order" description="It may have been removed, or you may not have access to it." />
      <OutlinePillButton label="Go back" onPress={onBack} style={styles.back} />
    </View>
  );
}

const styles = StyleSheet.create({
  skeletons: { gap: 12, paddingTop: spacing.md, paddingHorizontal: spacing.gutter },
  missing: { flex: 1, justifyContent: "center", paddingBottom: spacing.xxl },
  back: { alignSelf: "center" },
});
