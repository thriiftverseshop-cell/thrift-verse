import { LineIcon } from "@/components/_atomic/atoms";
import { AddEntryBar, EmptyState, ReelGridCard } from "@/components/_atomic/molecules";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, iconSizes, spacing } from "@/constants/tokens";
import { REEL_MAX_SECONDS, REEL_MIN_SECONDS, REEL_RULES_LINE } from "@/lib/reel-rules";
import React from "react";
import { StyleSheet, View } from "react-native";
import { ProfileProductGrid } from "../ProfileProductGrid";
import type { ReelsTabProps } from "./ReelsTab.types";

/** The three steps on the empty state — a real sequence, so it's numbered. */
const STEPS = [
  { title: "Pick a video", detail: `${REEL_MIN_SECONDS}–${REEL_MAX_SECONDS} s from your gallery` },
  { title: "Tag your items", detail: "1–5 of your listings" },
  { title: "Post", detail: "Live in Reels right away" },
];

/**
 * Profile Reels tab (Flow 04 R1 / O1): the "New reel" bar, then the closet's
 * reels as 9:13 cells with their state. Empty, it pitches reels rather than
 * apologising — most closets meet this screen before they watch one.
 */
export function ReelsTab({
  reels,
  loading,
  canPost,
  hasListings,
  newReelBar = true,
  onNewReel,
  onAddItem,
  onOpenSellerView,
  onPressReel,
  onOpenDetails,
}: ReelsTabProps) {
  // Store accounts in Buyer view: reels come with the Store Dashboard (C5).
  if (!canPost) {
    return (
      <View style={styles.storeNotice}>
        <EmptyState
          icon="video"
          title="Post reels from your dashboard"
          description="Store reels come with scheduling and per-reel performance, so they live in the Store Dashboard — not here."
        />
        {onOpenSellerView ? (
          <View style={styles.storeAction}>
            <Button label="Switch to Seller view" variant="secondary" onPress={onOpenSellerView} />
          </View>
        ) : null}
      </View>
    );
  }

  const empty = !loading && reels.length === 0;

  return (
    <View>
      {/* The dashed bar is the entry once there are reels to sit above. While
          the tab is empty the pitch below carries the one button — two entries
          for the same action is just a thing to read twice. */}
      {empty || !newReelBar ? null : (
        <View style={styles.addBar}>
          <AddEntryBar
            label="New reel"
            hint={hasListings ? REEL_RULES_LINE : "list an item first"}
            onPress={hasListings ? onNewReel : onAddItem}
          />
        </View>
      )}

      {empty ? (
        <View style={styles.pitch}>
          <EmptyState
            icon="video"
            title="No reels yet"
            description="Photos show the item. A reel shows the drape, the wash and the wear — the things buyers ask about."
            onAdd={hasListings ? onNewReel : onAddItem}
            addLabel={hasListings ? "Post your first reel" : "Add an item first"}
          />
          <View style={styles.steps}>
            {STEPS.map((step, index) => (
              <View key={step.title} style={styles.step}>
                <View style={styles.stepNumber}>
                  <Typography variation="overline" style={styles.stepNumberText}>
                    {index + 1}
                  </Typography>
                </View>
                <Typography variation="body-xs" style={styles.stepTitle}>
                  {step.title}
                </Typography>
                <Typography variation="caption" style={styles.stepDetail}>
                  {step.detail}
                </Typography>
              </View>
            ))}
          </View>
          <View style={styles.cta}>
            <Button
              label={hasListings ? "Post your first reel" : "Add an item first"}
              onPress={hasListings ? onNewReel : onAddItem}
              icon={<LineIcon name="plus" size={iconSizes.sm} color={colors.white} strokeWidth={2.4} />}
            />
            <Typography variation="caption" style={styles.rules}>
              {REEL_RULES_LINE} · we shrink it for you
            </Typography>
          </View>
        </View>
      ) : (
        <ProfileProductGrid
          items={reels}
          loading={loading}
          empty={{ icon: "video", title: "No reels yet", description: "" }}
          renderCard={(reel, width) => (
            <ReelGridCard
              width={width}
              thumbnailUri={reel.thumbnailUrl}
              views={reel.viewCount}
              price={reel.products[0]?.price}
              durationMs={reel.durationMs}
              state={reel.state}
              onPress={() => onPressReel(reel)}
              onLongPress={() => onOpenDetails(reel)}
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  addBar: { paddingTop: spacing.md, paddingHorizontal: spacing.gutter },
  pitch: { paddingTop: spacing.lg },
  steps: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.md,
  },
  step: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    padding: 10,
    backgroundColor: colors.white,
  },
  stepNumber: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumberText: { color: colors.white, fontFamily: fonts.extrabold, letterSpacing: 0 },
  stepTitle: { marginTop: 6, fontFamily: fonts.semibold, color: colors.ink },
  stepDetail: { color: colors.inkFaint },
  cta: { paddingHorizontal: spacing.gutter, paddingTop: spacing.md, gap: 8 },
  rules: { color: colors.inkFaint, textAlign: "center" },
  storeNotice: { paddingTop: spacing.lg },
  storeAction: { paddingHorizontal: spacing.gutter, paddingTop: spacing.md },
});
