import { LineIcon } from "@/components/_atomic/atoms";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius, spacing } from "@/constants/tokens";
import { formatRupees } from "@/lib/format-currency";
import { productImageUri } from "@/lib/home-feed";
import { listingStatus } from "@/lib/listing-status";
import { REEL_LIMITS } from "@/lib/types/reels";
import { Image } from "expo-image";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { TagItemsSheetProps } from "./TagItemsSheet.types";

/**
 * Pick the 1–5 listings a reel sells (Flow 04 R6b).
 *
 * Listings in review stay selectable with the consequence spelled out — their
 * reel waits for approval — because blocking them would stop a brand-new
 * closet, whose first listing is always pending, from posting at all.
 */
export function TagItemsSheet({
  visible,
  listings,
  selectedIds,
  onToggle,
  onClose,
}: TagItemsSheetProps) {
  const atMax = selectedIds.length >= REEL_LIMITS.maxItems;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Tag your items"
      subtitle="Pick 1–5 listings. These become the shoppable card on your reel."
      footer={
        <Button
          label={
            selectedIds.length === 0
              ? "Pick at least one item"
              : `Done · ${selectedIds.length} tagged`
          }
          disabled={selectedIds.length === 0}
          onPress={onClose}
        />
      }
    >
      <View style={styles.list}>
        {listings.map((product) => {
          const selected = selectedIds.includes(product.id);
          const status = listingStatus(product);
          const blocked = !selected && atMax;
          return (
            <Pressable
              key={product.id}
              onPress={() => onToggle(product.id)}
              disabled={blocked}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected, disabled: blocked }}
              accessibilityLabel={`${product.title}, ${formatRupees(product.price)}`}
            >
              {({ pressed }) => (
                <View style={[styles.row, pressed && styles.pressed, blocked && styles.blocked]}>
                  <View style={[styles.box, selected && styles.boxOn]}>
                    {selected ? (
                      <LineIcon name="check" size={12} color={colors.white} strokeWidth={3} />
                    ) : null}
                  </View>
                  <Image source={{ uri: productImageUri(product) }} style={styles.thumb} contentFit="cover" />
                  <View style={styles.text}>
                    <Typography variation="body-xs" style={styles.title} numberOfLines={1}>
                      {product.title}
                    </Typography>
                    <Typography variation="caption" style={styles.meta}>
                      {formatRupees(product.price)}
                      {status === "review" ? " · In review" : ""}
                    </Typography>
                  </View>
                  {status === "review" ? (
                    <View style={styles.reviewChip}>
                      <Typography variation="overline" style={styles.reviewChipText}>
                        IN REVIEW
                      </Typography>
                    </View>
                  ) : null}
                </View>
              )}
            </Pressable>
          );
        })}

        <Typography variation="caption" style={styles.note}>
          {atMax
            ? "That's the maximum of five. Untag one to swap it."
            : "A reel with only an in-review item waits for that item to be approved before it shows in the feeds."}
        </Typography>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: spacing.sm },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  pressed: { opacity: 0.7 },
  blocked: { opacity: 0.45 },
  box: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  boxOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  thumb: { width: 40, height: 40, borderRadius: 10, backgroundColor: colors.canvasSunk },
  text: { flex: 1, minWidth: 0 },
  title: { fontFamily: fonts.semibold, color: colors.ink },
  meta: { color: colors.inkFaint },
  reviewChip: {
    borderRadius: radius.pill,
    backgroundColor: colors.warningFill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  reviewChipText: { color: colors.warningText, letterSpacing: 0.4 },
  note: { color: colors.inkFaint, paddingTop: 10, lineHeight: 16 },
});
