import { ListGroup, ListRow } from "@/components/_atomic/molecules";
import { ReelsTab } from "@/components/closet-profile/ReelsTab";
import { ReelPickerSheets } from "@/components/reel-create";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius, spacing } from "@/constants/tokens";
import { useCreateReelPanel } from "@/hooks/useCreateReelPanel";
import { useStoreReelsSummary } from "@/hooks/useStoreReelsSummary";
import { useRouter } from "expo-router";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { ShopReelsProps } from "./ShopReels.types";

/** What a reel is for, left to right: people watch, people tap, people like. */
function Figure({ label, value, first }: { label: string; value: string; first?: boolean }) {
  return (
    <View style={[styles.figure, !first && styles.figureDivided]}>
      {/* overline = 11/14 caps · h4 = 16/22 */}
      <Typography variation="overline" style={styles.figureLabel} numberOfLines={1}>
        {label}
      </Typography>
      <Typography variation="h4" style={styles.figureValue} numberOfLines={1}>
        {value}
      </Typography>
    </View>
  );
}

const count = (value: number | undefined) => (value ?? 0).toLocaleString();

/**
 * My Shop → Reels: what every reel has done so far, the way into the studio,
 * then the store's reels in the same grid closets get — a reel reads the same
 * whoever posted it.
 *
 * The strip states the loop a reel exists for (watched → tapped → liked). Reel
 * *sales* would say it better, but nothing records which order came from which
 * reel, so this shows the three numbers we actually keep.
 */
export function ShopReels({ onAddItem }: ShopReelsProps) {
  const router = useRouter();
  const panel = useCreateReelPanel();
  const summary = useStoreReelsSummary(true);
  const { picker } = panel;
  const stats = summary.stats;

  return (
    <View>
      {stats && stats.total > 0 ? (
        <View style={styles.strip}>
          <Figure first label="Views" value={count(stats.views)} />
          <Figure label="Product taps" value={count(stats.taps)} />
          <Figure label="Likes" value={count(stats.likes)} />
        </View>
      ) : null}

      <View style={styles.studio}>
        <ListGroup>
          <ListRow
            icon="chart"
            label="Reel studio"
            value="Views and item taps"
            onPress={() => router.push("/reel/studio" as never)}
          />
        </ListGroup>
      </View>

      <ReelsTab
        reels={panel.reels}
        loading={panel.checking && panel.reels.length === 0}
        canPost
        hasListings={!panel.nothingToTag}
        onNewReel={picker.pick}
        onAddItem={onAddItem}
        onPressReel={(reel) => router.push(`/reel/${reel.id}?source=mine` as never)}
        onOpenDetails={(reel) => router.push(`/reel/${reel.id}/details` as never)}
      />

      <ReelPickerSheets
        permissionDenied={picker.permissionDenied}
        onDismissPermission={picker.dismissPermission}
        rejection={picker.rejection}
        rejectedDurationMs={picker.rejectedDurationMs}
        onDismissRejection={picker.dismissRejection}
        noItems={picker.noItems}
        onDismissNoItems={picker.dismissNoItems}
        onPickAgain={picker.pick}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: "row",
    marginTop: 12,
    marginHorizontal: spacing.gutter,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.card,
    backgroundColor: colors.white,
  },
  figure: { flex: 1, alignItems: "center", gap: 2, paddingHorizontal: 4 },
  figureDivided: { borderLeftWidth: 1, borderLeftColor: colors.line },
  figureLabel: { color: colors.inkFaint },
  figureValue: { fontFamily: fonts.extrabold, color: colors.ink, fontVariant: ["tabular-nums"] },
  studio: { paddingTop: 12, paddingHorizontal: spacing.gutter },
});
