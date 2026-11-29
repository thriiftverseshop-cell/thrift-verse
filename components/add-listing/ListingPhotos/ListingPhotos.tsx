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
 * The listing's photos as one strip: the cover slot first, then the other
 * photos, then an "Add photos" tile. The cover and the other photos each have
 * their own add tile, both there from the start, so it's clear which photo
 * buyers see in the grid and that more can go in beside it.
 */
export function ListingPhotos({
  cover,
  extras,
  maxExtras,
  min,
  onAddCover,
  onAddMore,
  onRemove,
  error,
}: ListingPhotosProps) {
  const count = (cover ? 1 : 0) + extras.length;

  return (
    <View style={styles.block}>
      <View style={styles.labelRow}>
        {/* overline = 11/14 caps · caption = 12/16 */}
        <Typography variation="overline" style={styles.label} accessibilityRole="header">
          Photos
        </Typography>
        <Typography variation="caption" style={error ? styles.countError : styles.count}>
          {error ?? `${count} of ${maxExtras + 1} · ${min} needed`}
        </Typography>
      </View>

      <View style={styles.row}>
        {cover ? (
          <PhotoTile uri={cover} cover onRemove={() => onRemove(0)} label="Remove cover photo" />
        ) : (
          <AddTile label="Cover" accessibilityLabel="Add the cover photo" onPress={onAddCover} error={!!error} />
        )}

        {extras.map((uri, index) => (
          <PhotoTile
            key={`${uri}-${index}`}
            uri={uri}
            onRemove={() => onRemove(index + 1)}
            label={`Remove photo ${index + 2}`}
          />
        ))}

        {extras.length < maxExtras ? (
          <AddTile label="Add photos" accessibilityLabel="Add more photos" onPress={onAddMore} />
        ) : null}
      </View>

      <Typography variation="caption" style={styles.hint}>
        Cover is what buyers see first. Add more angles, labels and any flaw — daylight and a plain background sell
        fastest.
      </Typography>
    </View>
  );
}

function PhotoTile({ uri, cover = false, onRemove, label }: { uri: string; cover?: boolean; onRemove: () => void; label: string }) {
  return (
    <View style={styles.tile}>
      <Image source={{ uri }} style={styles.photo} contentFit="cover" />
      {cover ? (
        <View style={styles.cover}>
          <Typography variation="caption" style={styles.coverText}>
            Cover
          </Typography>
        </View>
      ) : null}
      <Pressable onPress={onRemove} hitSlop={8} accessibilityRole="button" accessibilityLabel={label} style={styles.remove}>
        <LineIcon name="close" size={12} color={colors.white} strokeWidth={2.5} />
      </Pressable>
    </View>
  );
}

function AddTile({
  label,
  accessibilityLabel,
  onPress,
  error = false,
}: {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
  error?: boolean;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel}>
      {({ pressed }) => (
        <View style={[styles.tile, styles.add, error && styles.addError, pressed && styles.pressed]}>
          <LineIcon name="plus" size={iconSizes.md} color={colors.inkFaint} strokeWidth={2} />
          <Typography variation="caption" style={styles.addLabel}>
            {label}
          </Typography>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  block: { gap: 8, marginTop: spacing.xs },
  labelRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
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
  hint: { color: colors.inkFaint, lineHeight: 16 },
});
