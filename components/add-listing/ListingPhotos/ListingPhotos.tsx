import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts, iconSizes, radius, spacing } from "@/constants/tokens";
import { Image } from "expo-image";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { ListingPhotosProps } from "./ListingPhotos.types";

// 3:4, the ratio product cards and the product page use.
const TILE_W = 96;
const TILE_H = 128;

/**
 * The listing's photos as one strip, cover first. The seller adds to the end
 * and removes with the corner X; the first tile is badged, because which photo
 * buyers see in the grid is the one thing this control has to make obvious.
 */
export function ListingPhotos({ uris, max, min, onAdd, onRemove, error }: ListingPhotosProps) {
  return (
    <View style={styles.block}>
      <View style={styles.labelRow}>
        {/* overline = 11/14 caps · caption = 12/16 */}
        <Typography variation="overline" style={styles.label} accessibilityRole="header">
          Photos
        </Typography>
        <Typography variation="caption" style={error ? styles.countError : styles.count}>
          {error ?? `${uris.length} of ${max} · ${min} needed`}
        </Typography>
      </View>

      <View style={styles.row}>
        {uris.map((uri, index) => (
          <View key={`${uri}-${index}`} style={styles.tile}>
            <Image source={{ uri }} style={styles.photo} contentFit="cover" />
            {index === 0 ? (
              <View style={styles.cover}>
                <Typography variation="caption" style={styles.coverText}>
                  Cover
                </Typography>
              </View>
            ) : null}
            <Pressable
              onPress={() => onRemove(index)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={index === 0 ? "Remove cover photo" : `Remove photo ${index + 1}`}
              style={styles.remove}
            >
              <LineIcon name="close" size={12} color={colors.white} strokeWidth={2.5} />
            </Pressable>
          </View>
        ))}

        {uris.length < max ? (
          <Pressable
            onPress={onAdd}
            accessibilityRole="button"
            accessibilityLabel={uris.length === 0 ? "Add the cover photo" : "Add a photo"}
          >
            {({ pressed }) => (
              <View style={[styles.tile, styles.add, error && styles.addError, pressed && styles.pressed]}>
                <LineIcon name="plus" size={iconSizes.md} color={colors.inkFaint} strokeWidth={2} />
                <Typography variation="caption" style={styles.addLabel}>
                  {uris.length === 0 ? "Cover" : "Add"}
                </Typography>
              </View>
            )}
          </Pressable>
        ) : null}
      </View>

      <Typography variation="caption" style={styles.hint}>
        Daylight, plain background, and a shot of any flaw — those sell fastest.
      </Typography>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 8, marginTop: spacing.xs },
  labelRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingHorizontal: 6 },
  label: { color: colors.inkFaint },
  count: { color: colors.inkSoft, fontFamily: fonts.medium },
  countError: { color: colors.error, fontFamily: fonts.bold },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  tile: {
    width: TILE_W,
    height: TILE_H,
    borderRadius: radius.img,
    overflow: "hidden",
    backgroundColor: colors.canvasSunk,
  },
  photo: { width: "100%", height: "100%" },
  cover: {
    position: "absolute",
    left: 6,
    bottom: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: alpha(colors.ink, 0.75),
  },
  coverText: { color: colors.white, fontFamily: fonts.bold },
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
  addError: { borderColor: colors.error },
  pressed: { backgroundColor: colors.canvasSunk },
  addLabel: { fontFamily: fonts.bold, color: colors.inkFaint },
  hint: { color: colors.inkFaint, paddingHorizontal: 6, lineHeight: 16 },
});
