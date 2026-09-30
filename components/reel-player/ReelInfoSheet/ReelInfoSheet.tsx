import { LineIcon } from "@/components/_atomic/atoms";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { authorNoun, unnamedAuthor } from "@/lib/reel-copy";
import { colors, fonts, radius, spacing } from "@/constants/tokens";
import { formatRupees } from "@/lib/format-currency";
import { daysAgoLabel } from "@/lib/relative-time";
import { getProductImageUrl, getProfileImageUrl } from "@/lib/storage-helpers";
import { formatDuration } from "@/lib/reel-rules";
import { Image } from "expo-image";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { ReelInfoSheetProps } from "./ReelInfoSheet.types";

/**
 * The reel's details, opened from the caption (Flow 04 V2).
 *
 * A sheet rather than a screen: the video keeps playing behind it, and what it
 * carries is everything the overlay can't — the full caption, who posted it and
 * from where, how old it is, and *every* tagged item with its own View button.
 */
export function ReelInfoSheet({
  visible,
  reel,
  following,
  onClose,
  onOpenAuthor,
  onFollow,
  onOpenProduct,
  onSeeSimilar,
  onReport,
}: ReelInfoSheetProps) {
  if (!reel) return null;

  const handle = reel.author.username ? `@${reel.author.username}` : null;
  const where = [handle, reel.author.district].filter(Boolean).join(" · ");

  return (
    <BottomSheet visible={visible} onClose={onClose} title="In this reel">
      <View style={styles.body}>
        <View style={styles.author}>
          <Pressable onPress={onOpenAuthor} accessibilityRole="button" style={styles.authorTap}>
            <Image
              source={{ uri: reel.author.avatar ? getProfileImageUrl(reel.author.avatar) : undefined }}
              style={styles.avatar}
              contentFit="cover"
            />
            <View style={styles.authorText}>
              <Typography variation="body-xs" style={styles.authorName} numberOfLines={1}>
                {reel.author.name ?? handle ?? unnamedAuthor(authorNoun(reel.author))}
              </Typography>
              {where ? (
                <Typography variation="caption" style={styles.authorMeta} numberOfLines={1}>
                  {where}
                </Typography>
              ) : null}
            </View>
          </Pressable>
          {reel.isMine ? null : (
            <Button
              label={following ? "Following" : "Follow"}
              variant={following ? "secondary" : "primary"}
              size="small"
              fullWidth={false}
              onPress={onFollow}
            />
          )}
        </View>

        {reel.caption ? (
          <Typography variation="body-xs" style={styles.caption}>
            {reel.caption}
          </Typography>
        ) : null}

        <View style={styles.facts}>
          <Fact icon="clock" text={daysAgoLabel(reel.createdAt)} />
          <Fact icon="eye" text={`${reel.viewCount.toLocaleString()} views`} />
          <Fact icon="video" text={formatDuration(reel.durationMs)} />
          <Fact icon="heart" text={reel.likeCount.toLocaleString()} />
        </View>

        <View style={styles.labelRow}>
          <Typography variation="overline" style={styles.label}>
            Items in this reel
          </Typography>
          <Typography variation="caption" style={styles.labelCount}>
            {reel.products.length}
          </Typography>
        </View>

        <View style={styles.list}>
          {reel.products.map((product) => {
            const sold = product.availability !== "available";
            return (
              <View key={product.id} style={styles.row}>
                <Image
                  source={{ uri: product.coverImage ? getProductImageUrl(product.coverImage) : undefined }}
                  style={[styles.thumb, sold && styles.thumbSold]}
                  contentFit="cover"
                />
                <View style={styles.rowText}>
                  <Typography variation="body-xs" style={styles.rowTitle} numberOfLines={1}>
                    {product.title}
                  </Typography>
                  <Typography variation="caption" style={styles.rowMeta}>
                    {formatRupees(product.price)}
                    {product.condition ? ` · ${product.condition}` : ""}
                    {sold ? " · Sold" : ""}
                  </Typography>
                </View>
                <Button
                  label={sold ? "See similar" : "View"}
                  variant={sold ? "secondary" : "primary"}
                  size="small"
                  fullWidth={false}
                  onPress={() => (sold ? onSeeSimilar(product) : onOpenProduct(product))}
                />
              </View>
            );
          })}
        </View>

        {reel.isMine ? null : (
          <Pressable onPress={onReport} accessibilityRole="button">
            <View style={styles.report}>
              <LineIcon name="flag" size={13} color={colors.inkFaint} />
              <Typography variation="caption" style={styles.reportText}>
                Report this reel
              </Typography>
            </View>
          </Pressable>
        )}
      </View>
    </BottomSheet>
  );
}

function Fact({ icon, text }: { icon: "clock" | "eye" | "video" | "heart"; text: string }) {
  return (
    <View style={styles.fact}>
      <LineIcon name={icon} size={12} color={colors.inkSoft} />
      <Typography variation="caption" style={styles.factText}>
        {text}
      </Typography>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: 12, paddingBottom: spacing.sm },
  author: { flexDirection: "row", alignItems: "center", gap: 10 },
  authorTap: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, minWidth: 0 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.canvasSunk },
  authorText: { flex: 1, minWidth: 0 },
  authorName: { fontFamily: fonts.bold, color: colors.ink },
  authorMeta: { color: colors.inkFaint },
  caption: { color: colors.ink, lineHeight: 19 },
  facts: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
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
  factText: { color: colors.inkSoft, fontFamily: fonts.semibold },
  labelRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" },
  label: { color: colors.inkFaint },
  labelCount: { color: colors.inkFaint },
  list: {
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
  thumbSold: { opacity: 0.55 },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { fontFamily: fonts.semibold, color: colors.ink },
  rowMeta: { color: colors.inkFaint },
  report: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingTop: 2 },
  reportText: { color: colors.inkFaint, fontFamily: fonts.medium },
});
