import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts, iconSizes, radius } from "@/constants/tokens";
import { Image } from "expo-image";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { PhotoStripProps } from "./PhotoStrip.types";

const TILE = 96;

/** A few photos you can add to and remove from — screenshots, refund evidence. */
export function PhotoStrip({ uris, max, onAdd, onRemove, disabled = false }: PhotoStripProps) {
  return (
    <View style={styles.row}>
      {uris.map((uri, index) => (
        <View key={`${uri}-${index}`} style={styles.tile}>
          <Image source={{ uri }} style={styles.photo} contentFit="cover" />
          <Pressable
            onPress={() => onRemove(index)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Remove photo ${index + 1}`}
            style={styles.remove}
          >
            <LineIcon name="close" size={12} color={colors.white} strokeWidth={2.5} />
          </Pressable>
        </View>
      ))}
      {uris.length < max ? (
        <Pressable onPress={onAdd} disabled={disabled} accessibilityRole="button" accessibilityLabel="Add a photo">
          <View style={[styles.tile, styles.add]}>
            <LineIcon name="plus" size={iconSizes.md} color={colors.inkFaint} strokeWidth={2} />
            {/* caption = 12/16 */}
            <Typography variation="caption" style={styles.addLabel}>
              Add
            </Typography>
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tile: { width: TILE, height: TILE, borderRadius: radius.img, overflow: "hidden", backgroundColor: colors.canvasSunk },
  photo: { width: "100%", height: "100%" },
  remove: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: alpha(colors.ink, 0.75),
  },
  add: {
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: colors.lineStrong,
    backgroundColor: colors.canvas,
  },
  addLabel: { fontFamily: fonts.bold, color: colors.inkFaint },
});
