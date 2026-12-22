import { LineIcon } from "@/components/_atomic/atoms";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts, radius, spacing } from "@/constants/tokens";
import { useIsStoreAccount } from "@/hooks/useIsClosetLayout";
import { formatRupees } from "@/lib/format-currency";
import { productImageUri } from "@/lib/home-feed";
import { listingStatus } from "@/lib/listing-status";
import { REEL_LIMITS } from "@/lib/types/reels";
import { formatDuration } from "@/lib/reel-rules";
import { Image } from "expo-image";
import React from "react";
import { Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import type { ReelDetailsStepProps } from "./ReelDetailsStep.types";

const STATUS_NOTE = {
  active: "Active",
  review: "In review",
  sold: "Sold",
  rejected: "Not approved",
} as const;

/**
 * Step 2 of posting (Flow 04 R6), and the edit screen (O3): caption and tagged
 * items, with the cover pinned beside the caption. "Where it shows" is there
 * because sellers ask it constantly — better answered before posting than in
 * support afterwards.
 */
export function ReelDetailsStep({
  coverUri,
  durationMs,
  caption,
  onCaption,
  selected,
  onOpenTagSheet,
  onUntag,
  onSubmit,
  submitLabel,
  canSubmit,
  editing = false,
}: ReelDetailsStepProps) {
  const isStore = useIsStoreAccount();

  return (
    <View style={styles.wrap}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.captionRow}>
          <View style={styles.cover}>
            <Image source={{ uri: coverUri }} style={styles.coverImage} contentFit="cover" />
            <View style={styles.coverDuration}>
              <Typography variation="caption" style={styles.coverDurationText}>
                {formatDuration(durationMs)}
              </Typography>
            </View>
          </View>

          <View style={styles.captionBox}>
            <TextInput
              value={caption}
              onChangeText={onCaption}
              placeholder="Say what it is, how it fits, where it's from…"
              placeholderTextColor={colors.inkFaint}
              multiline
              maxLength={REEL_LIMITS.maxCaption}
              style={styles.captionInput}
              accessibilityLabel="Caption"
            />
            <Typography variation="caption" style={styles.count}>
              {caption.length} / {REEL_LIMITS.maxCaption}
            </Typography>
          </View>
        </View>

        {editing ? (
          <Typography variation="caption" style={styles.hint}>
            The video and its cover can&apos;t be changed. Post a new reel for a different cut.
          </Typography>
        ) : null}

        <View style={styles.labelRow}>
          <Typography variation="overline" style={styles.label}>
            Tagged items
          </Typography>
          <Typography variation="caption" style={styles.labelCount}>
            {selected.length} of {REEL_LIMITS.maxItems}
          </Typography>
        </View>

        <View style={styles.list}>
          {selected.map((product) => (
            <View key={product.id} style={styles.row}>
              <Image source={{ uri: productImageUri(product) }} style={styles.thumb} contentFit="cover" />
              <View style={styles.rowText}>
                <Typography variation="body-xs" style={styles.rowTitle} numberOfLines={1}>
                  {product.title}
                </Typography>
                <Typography variation="caption" style={styles.rowMeta}>
                  {formatRupees(product.price)} · {STATUS_NOTE[listingStatus(product)]}
                </Typography>
              </View>
              <Pressable
                onPress={() => onUntag(product.id)}
                accessibilityRole="button"
                accessibilityLabel={`Untag ${product.title}`}
                hitSlop={8}
              >
                <View style={styles.remove}>
                  <LineIcon name="close" size={12} color={colors.inkSoft} strokeWidth={2.4} />
                </View>
              </Pressable>
            </View>
          ))}

          <Pressable onPress={onOpenTagSheet} accessibilityRole="button">
            {({ pressed }) => (
              <View style={[styles.addRow, pressed && styles.pressed]}>
                <LineIcon name="plus" size={14} color={colors.caramel} strokeWidth={2.4} />
                <Typography variation="body-xs" style={styles.addRowText}>
                  {selected.length === 0 ? "Tag an item" : "Tag another item"}
                </Typography>
              </View>
            )}
          </Pressable>
        </View>

        <Typography variation="caption" style={styles.hint}>
          Buyers tap these to buy, so a reel needs at least one. Only your own listings can be
          tagged — sold ones can&apos;t.
        </Typography>

        {editing ? null : (
          <>
            <View style={styles.labelRow}>
              <Typography variation="overline" style={styles.label}>
                Where it shows
              </Typography>
            </View>
            <View style={styles.facts}>
              {[
                { icon: "video", text: "Reels · For You" },
                { icon: "search", text: "Explore" },
                { icon: "store", text: "Home rail" },
                { icon: "user", text: isStore ? "Your store" : "Your closet" },
              ].map((fact) => (
                <View key={fact.text} style={styles.fact}>
                  <LineIcon name={fact.icon as "video"} size={12} color={colors.inkSoft} />
                  <Typography variation="caption" style={styles.factText}>
                    {fact.text}
                  </Typography>
                </View>
              ))}
            </View>
          </>
        )}

        {/* Ends the form and scrolls with it — never pinned over the keyboard. */}
        <View style={styles.footer}>
          <Button label={submitLabel} disabled={!canSubmit} onPress={onSubmit} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  content: { flexGrow: 1 },
  captionRow: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.md,
  },
  cover: { width: 62, height: 90, borderRadius: 12, overflow: "hidden", backgroundColor: colors.canvasSunk },
  coverImage: { width: "100%", height: "100%" },
  coverDuration: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: alpha(colors.ink, 0.45),
    alignItems: "center",
    paddingVertical: 2,
  },
  coverDurationText: { color: colors.white, fontFamily: fonts.bold },
  captionBox: {
    flex: 1,
    minHeight: 90,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    borderRadius: radius.img,
    paddingHorizontal: 12,
    paddingTop: 9,
    paddingBottom: 22,
  },
  captionInput: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 19,
    color: colors.ink,
    textAlignVertical: "top",
  },
  count: { position: "absolute", right: 10, bottom: 6, color: colors.inkFaint },
  labelRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    paddingHorizontal: spacing.gutter + 4,
    paddingTop: spacing.md,
    paddingBottom: 7,
  },
  label: { color: colors.inkFaint },
  labelCount: { color: colors.caramel, fontFamily: fonts.bold },
  list: {
    marginHorizontal: spacing.gutter,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 9,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    backgroundColor: colors.white,
  },
  thumb: { width: 40, height: 40, borderRadius: 10, backgroundColor: colors.canvasSunk },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { fontFamily: fonts.semibold, color: colors.ink },
  rowMeta: { color: colors.inkFaint },
  remove: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.canvas,
    alignItems: "center",
    justifyContent: "center",
  },
  addRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 11,
    backgroundColor: colors.canvas,
  },
  pressed: { opacity: 0.7 },
  addRowText: { fontFamily: fonts.bold, color: colors.caramel },
  hint: {
    color: colors.inkFaint,
    paddingHorizontal: spacing.gutter + 4,
    paddingTop: 8,
    lineHeight: 16,
  },
  facts: { flexDirection: "row", flexWrap: "wrap", gap: 6, paddingHorizontal: spacing.gutter + 2 },
  fact: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    height: 26,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.canvas,
  },
  factText: { color: colors.inkSoft, fontFamily: fonts.medium },
  footer: { marginTop: "auto", padding: spacing.gutter, paddingTop: spacing.md },
});
