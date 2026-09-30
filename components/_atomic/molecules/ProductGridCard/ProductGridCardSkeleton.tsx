import { SkeletonLoader } from "@/components/atoms/SkeletonLoader";
import { radius } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";

/** Loading placeholder with ProductGridCard's footprint. */
export function ProductGridCardSkeleton({ width }: { width: number }) {
  return (
    <View style={{ width }}>
      <SkeletonLoader width={width} height={width * 1.25} borderRadius={radius.img} />
      <SkeletonLoader width={width * 0.7} height={15} borderRadius={4} style={styles.line} />
      <SkeletonLoader width={width * 0.4} height={15} borderRadius={4} style={styles.line} />
    </View>
  );
}

const styles = StyleSheet.create({
  line: {
    marginTop: 10,
  },
});
