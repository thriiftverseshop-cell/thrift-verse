import { colors } from "@/constants/tokens";
import { Image } from "expo-image";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { ThumbStackProps } from "./ThumbStack.types";

/** One or two small product photos side by side — an order's items at a glance. */
export function ThumbStack({ uris, size = 46 }: ThumbStackProps) {
  const shown = uris.length > 0 ? uris.slice(0, 2) : [null];
  const shape = { width: size, height: size, borderRadius: Math.round(size * 0.26) };

  return (
    <View style={styles.row}>
      {shown.map((uri, index) => (
        <View key={uri ?? index} style={[styles.thumb, shape]}>
          {uri ? <Image source={{ uri }} style={styles.fill} contentFit="cover" transition={150} /> : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 8 },
  thumb: { overflow: "hidden", backgroundColor: colors.canvasSunk },
  fill: { width: "100%", height: "100%" },
});
