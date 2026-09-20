import { LineIcon } from "@/components/_atomic/atoms";
import { BackTopBar, EmptyState, OverflowMenu, type OverflowMenuItem } from "@/components/_atomic/molecules";
import { ActionModal } from "@/components/ui/ActionModal";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { alpha, colors, fonts, radius, spacing } from "@/constants/tokens";
import { useIsStoreAccount } from "@/hooks/useIsClosetLayout";
import { authorNoun, ownNumbersCopy, yourPlace } from "@/lib/reel-copy";
import { formatRupees } from "@/lib/format-currency";
import { useReelDetails } from "@/hooks/useReelDetails";
import { daysAgoLabel } from "@/lib/relative-time";
import { getProductImageUrl } from "@/lib/storage-helpers";
import { formatDuration } from "@/lib/reel-rules";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ReelStatusBanner } from "../ReelStatusBanner";
import type { ReelDetailsScreenProps } from "./ReelDetailsScreen.types";

const AVAILABILITY_LABEL = {
  available: "Active",
  sold: "Sold",
  in_review: "In review",
  unavailable: "Not listed",
} as const;

/**
 * The owner's reel page (Flow 04 O2, notes 7–8): four numbers, the one ratio
 * that means something, and which tagged item earned the taps.
 *
 * The three things you can still do to a posted reel — edit, hide, delete —
 * live in the ⋯ menu in the top bar, the same place the owner's listing page
 * keeps them, so the page itself stays about the numbers. Hide and delete ask
 * first, in the app's ActionModal like "Delete this listing?"; unhiding only
 * puts something back, so it doesn't.
 */
export function ReelDetailsScreen({ reelId }: ReelDetailsScreenProps) {
  const router = useRouter();
  const details = useReelDetails(reelId);
  const { reel, loading, busy, toggleHidden } = details;
  const [confirmHide, setConfirmHide] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // "your store" / "your closet" — what the owner reading this warning is.
  const place = yourPlace(useIsStoreAccount());

  const hide = async () => {
    await toggleHidden();
    setConfirmHide(false);
  };

  // Deleting closes the screen, so the modal only needs closing if it failed.
  const remove = async () => {
    if (!(await details.remove())) setConfirmDelete(false);
  };

  const hidden = reel?.state === "hidden";
  // A reel our team took down can't be put back by hiding and unhiding it.
  const menuItems: OverflowMenuItem[] = [
    { label: "Edit reel", icon: "pencil", onPress: details.edit },
    ...(reel?.state === "removed"
      ? []
      : [
          {
            label: hidden ? "Unhide reel" : "Hide reel",
            icon: hidden ? ("eye" as const) : ("eye-off" as const),
            onPress: hidden ? () => void toggleHidden() : () => setConfirmHide(true),
          },
        ]),
    { label: "Delete reel", icon: "trash", tone: "danger", onPress: () => setConfirmDelete(true) },
  ];

  const tapRate = reel && reel.viewCount > 0 ? (reel.productTapCount / reel.viewCount) * 100 : 0;
  const pendingItem = reel?.products.find((product) => product.availability === "in_review")?.title;

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />

      <BackTopBar
        title="Reel details"
        onBack={() => router.back()}
        // Only the closet that posted it gets the tools.
        right={reel?.isMine ? <OverflowMenu items={menuItems} accessibilityLabel="Reel options" /> : undefined}
      />

      {loading ? (
        <View style={styles.centre}>
          <ActivityIndicator color={colors.ink} />
        </View>
      ) : !reel ? (
        <View style={styles.centre}>
          <EmptyState
            icon="eye-off"
            title="This reel isn't available"
            description="It may have been deleted. Your other reels are on your profile."
          />
        </View>
      ) : !reel.isMine ? (
        // Insights belong to whoever posted it. A deep link to this screen
        // from anyone else gets the reel itself, not its numbers.
        <View style={styles.centre}>
          <EmptyState icon="lock" {...ownNumbersCopy(authorNoun(reel.author))} />
          <View style={styles.watchInstead}>
            <Button
              label="Watch the reel"
              onPress={() => router.replace(`/reel/${reel.id}` as never)}
            />
          </View>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          <View style={styles.top}>
            <Pressable onPress={details.watch} accessibilityRole="button" accessibilityLabel="Watch this reel">
              <View style={styles.cover}>
                <Image source={{ uri: reel.thumbnailUrl }} style={styles.coverImage} contentFit="cover" />
                <View style={styles.coverPlay}>
                  <LineIcon name="play" size={13} color={colors.white} fill={colors.white} />
                </View>
                <View style={styles.coverDuration}>
                  <Typography variation="caption" style={styles.coverDurationText}>
                    {formatDuration(reel.durationMs)}
                  </Typography>
                </View>
              </View>
            </Pressable>

            <View style={styles.topText}>
              <Typography variation="body-xs" style={styles.posted}>
                Posted {daysAgoLabel(reel.createdAt)}
              </Typography>
              {reel.caption ? (
                <Typography variation="caption" style={styles.caption} numberOfLines={4}>
                  {reel.caption}
                </Typography>
              ) : (
                <Typography variation="caption" style={styles.noCaption}>
                  No caption
                </Typography>
              )}
            </View>
          </View>

          <ReelStatusBanner
            state={reel.state}
            reason={reel.moderationReason}
            pendingItem={pendingItem}
            onUnhide={hidden ? toggleHidden : undefined}
          />

          <View style={styles.tiles}>
            <Tile label="Views" value={reel.viewCount} note={reel.uniqueViewers ? `${reel.uniqueViewers.toLocaleString()} people` : undefined} />
            <Tile
              label="Likes"
              value={reel.likeCount}
              note={reel.viewCount > 0 ? `${((reel.likeCount / reel.viewCount) * 100).toFixed(1)}% of viewers` : undefined}
            />
            <Tile label="Item taps" value={reel.productTapCount} note="opened a product" />
            <Tile label="Comments" value={reel.commentCount} note="questions asked" />
          </View>

          {reel.viewCount > 0 ? (
            <View style={styles.rate}>
              <Typography variation="h4" style={styles.rateValue}>
                {tapRate.toFixed(1)}%
              </Typography>
              <Typography variation="caption" style={styles.rateText}>
                of everyone who watched tapped an item — {reel.productTapCount} taps from{" "}
                {reel.viewCount.toLocaleString()} views. This is the number a clearer cover and a
                shorter caption move.
              </Typography>
            </View>
          ) : null}

          <View style={styles.labelRow}>
            <Typography variation="overline" style={styles.label}>
              Tagged items
            </Typography>
            <Typography variation="caption" style={styles.labelNote}>
              Taps since posting
            </Typography>
          </View>

          <View style={styles.list}>
            {reel.products.map((product, index) => (
              <Pressable
                key={product.id}
                onPress={() => router.push(`/product/${product.id}` as never)}
                accessibilityRole="button"
              >
                <View style={[styles.row, index > 0 && styles.rowDivider]}>
                  <Image
                    source={{ uri: product.coverImage ? getProductImageUrl(product.coverImage) : undefined }}
                    style={[styles.thumb, product.availability !== "available" && styles.thumbQuiet]}
                    contentFit="cover"
                  />
                  <View style={styles.rowText}>
                    <Typography variation="body-xs" style={styles.rowTitle} numberOfLines={1}>
                      {product.title}
                    </Typography>
                    <Typography variation="caption" style={styles.rowMeta}>
                      {formatRupees(product.price)} · {AVAILABILITY_LABEL[product.availability]}
                    </Typography>
                  </View>
                  <Typography variation="h4" style={styles.taps}>
                    {product.tapCount}
                  </Typography>
                </View>
              </Pressable>
            ))}
          </View>

        </ScrollView>
      )}

      <ActionModal
        visible={confirmHide}
        icon={<LineIcon name="eye-off" size={24} color={colors.ink} />}
        title="Hide this reel?"
        description={`Only you will see it — it leaves Reels, Explore and ${place} until you unhide it. Its views, likes and comments are kept.`}
        primaryLabel={busy ? "Hiding…" : "Hide reel"}
        secondaryLabel="Keep it visible"
        onPrimary={hide}
        onSecondary={() => setConfirmHide(false)}
        primaryLoading={busy}
      />

      <ActionModal
        visible={confirmDelete}
        tone="error"
        icon={<LineIcon name="trash" size={24} color={colors.error} />}
        title="Delete this reel?"
        description={
          reel
            ? `Its ${reel.viewCount.toLocaleString()} views, ${reel.likeCount} likes and ${reel.commentCount} comments go with it, and it disappears from Reels, Explore and ${place}. This can't be undone.`
            : ""
        }
        primaryLabel={busy ? "Deleting…" : "Delete reel"}
        secondaryLabel="Keep it"
        onPrimary={remove}
        onSecondary={() => setConfirmDelete(false)}
        primaryLoading={busy}
      >
        <View style={styles.keepNote}>
          <LineIcon name="hanger" size={15} color={colors.inkSoft} />
          <Typography variation="caption" style={styles.keepNoteText}>
            Your listings stay — every tagged item remains for sale.
          </Typography>
        </View>
      </ActionModal>
    </SafeAreaView>
  );
}

function Tile({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <View style={styles.tile}>
      <Typography variation="overline" style={styles.tileLabel}>
        {label}
      </Typography>
      <Typography variation="h2" style={styles.tileValue}>
        {value.toLocaleString()}
      </Typography>
      {note ? (
        <Typography variation="caption" style={styles.tileNote}>
          {note}
        </Typography>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  centre: { flex: 1, justifyContent: "center" },
  watchInstead: { paddingHorizontal: spacing.gutter, paddingTop: spacing.md },
  body: { paddingBottom: 40 },
  top: { flexDirection: "row", gap: 13, paddingHorizontal: spacing.gutter, paddingTop: spacing.md },
  cover: { width: 88, height: 127, borderRadius: 14, overflow: "hidden", backgroundColor: colors.inkDeep },
  coverImage: { width: "100%", height: "100%" },
  coverPlay: {
    position: "absolute",
    top: "50%",
    left: "50%",
    width: 34,
    height: 34,
    marginLeft: -17,
    marginTop: -17,
    borderRadius: 17,
    backgroundColor: alpha(colors.ink, 0.38),
    alignItems: "center",
    justifyContent: "center",
  },
  coverDuration: {
    position: "absolute",
    right: 6,
    bottom: 6,
    borderRadius: 5,
    backgroundColor: alpha(colors.ink, 0.45),
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  coverDurationText: { color: colors.white, fontFamily: fonts.bold },
  topText: { flex: 1, minWidth: 0, gap: 5 },
  posted: { fontFamily: fonts.bold, color: colors.ink },
  caption: { color: colors.inkSoft, lineHeight: 17 },
  noCaption: { color: colors.inkFaint, fontStyle: "italic" },
  tiles: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.md,
  },
  tile: {
    flexGrow: 1,
    flexBasis: "46%",
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: colors.white,
  },
  tileLabel: { color: colors.inkFaint },
  tileValue: { fontFamily: fonts.extrabold, color: colors.ink, fontVariant: ["tabular-nums"] },
  tileNote: { color: colors.inkFaint },
  rate: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginHorizontal: spacing.gutter,
    marginTop: 8,
    padding: 10,
    borderRadius: 14,
    backgroundColor: colors.tanWash,
    borderWidth: 1,
    borderColor: alpha(colors.caramel, 0.2),
  },
  rateValue: { color: colors.caramel, fontFamily: fonts.extrabold, fontVariant: ["tabular-nums"] },
  rateText: { flex: 1, color: colors.inkSoft, lineHeight: 16 },
  labelRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    paddingHorizontal: spacing.gutter + 4,
    paddingTop: spacing.md,
    paddingBottom: 7,
  },
  label: { color: colors.inkFaint },
  labelNote: { color: colors.inkFaint },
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
    backgroundColor: colors.white,
  },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.line },
  thumb: { width: 40, height: 40, borderRadius: 10, backgroundColor: colors.canvasSunk },
  thumbQuiet: { opacity: 0.55 },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { fontFamily: fonts.semibold, color: colors.ink },
  rowMeta: { color: colors.inkFaint },
  taps: { fontFamily: fonts.extrabold, color: colors.ink, fontVariant: ["tabular-nums"] },
  keepNote: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    padding: 10,
    borderRadius: 12,
    backgroundColor: colors.canvasSunk,
  },
  keepNoteText: { flex: 1, color: colors.inkSoft, lineHeight: 16 },
});
