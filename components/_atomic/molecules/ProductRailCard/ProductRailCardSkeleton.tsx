import { SkeletonLoader } from "@/components/atoms/SkeletonLoader";
import { radius } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import { RAIL_CARD_SIZE } from "./ProductRailCard";

/** Loading placeholder with ProductRailCard's footprint. */
export function ProductRailCardSkeleton() {
  return (
    <View style={styles.card}>
      <SkeletonLoader width={RAIL_CARD_SIZE} height={RAIL_CARD_SIZE} borderRadius={radius.img} />
      <SkeletonLoader width={RAIL_CARD_SIZE * 0.72} height={13} borderRadius={4} style={styles.line} />
      <SkeletonLoader width={RAIL_CARD_SIZE * 0.44} height={13} borderRadius={4} style={styles.line} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: RAIL_CARD_SIZE,
  },
  line: {
    marginTop: 8,
  },
});
