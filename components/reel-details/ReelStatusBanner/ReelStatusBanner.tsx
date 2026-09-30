import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { ReelStatusBannerProps } from "./ReelStatusBanner.types";

/**
 * Why the reel is or isn't showing (Flow 04 O5, note 8).
 *
 * The wording is deliberately plain about who is responsible and what fixes
 * it — a seller whose reel isn't in the feed needs to know whether it's them,
 * us, or a listing still in review.
 */
export function ReelStatusBanner({ state, reason, pendingItem, onUnhide }: ReelStatusBannerProps) {
  if (state === "live") {
    return (
      <View style={[styles.banner, styles.live]}>
        <LineIcon name="check" size={16} color={colors.successText} strokeWidth={2.4} />
        <View style={styles.text}>
          <Typography variation="body-xs" style={[styles.title, styles.liveTitle]}>
            Live
          </Typography>
          <Typography variation="caption" style={[styles.body, styles.liveBody]}>
            Anyone can watch it and tap through to your items.
          </Typography>
        </View>
      </View>
    );
  }

  if (state === "in_review") {
    return (
      <View style={[styles.banner, styles.review]}>
        <LineIcon name="clock" size={16} color={colors.warningText} />
        <View style={styles.text}>
          <Typography variation="body-xs" style={[styles.title, styles.reviewTitle]}>
            Waiting on your item
          </Typography>
          <Typography variation="caption" style={[styles.body, styles.reviewBody]}>
            {pendingItem
              ? `This reel shows up once ${pendingItem} is approved — usually within a day. You can watch it here meanwhile.`
              : "This reel shows up once its tagged item is approved — usually within a day."}
          </Typography>
        </View>
      </View>
    );
  }

  if (state === "hidden") {
    return (
      <View style={[styles.banner, styles.hidden]}>
        <LineIcon name="eye-off" size={16} color={colors.inkSoft} />
        <View style={styles.text}>
          <Typography variation="body-xs" style={styles.title}>
            Hidden by you
          </Typography>
          <Typography variation="caption" style={styles.body}>
            Only you can see it. Its views and likes are kept.
          </Typography>
        </View>
        {onUnhide ? (
          <Pressable onPress={onUnhide} accessibilityRole="button" hitSlop={8}>
            <Typography variation="caption" style={styles.action}>
              Unhide
            </Typography>
          </Pressable>
        ) : null}
      </View>
    );
  }

  return (
    <View style={[styles.banner, styles.removed]}>
      <LineIcon name="flag" size={16} color={colors.errorText} />
      <View style={styles.text}>
        <Typography variation="body-xs" style={[styles.title, styles.removedTitle]}>
          Removed by Thriftverse
        </Typography>
        <Typography variation="caption" style={[styles.body, styles.removedBody]}>
          {reason
            ? `Reason given: ${reason}`
            : "It broke one of our selling rules. Post a new reel, or write to support if this looks wrong."}
        </Typography>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginHorizontal: spacing.gutter,
    marginTop: 10,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  live: { backgroundColor: colors.successSurface, borderColor: colors.successBorder },
  review: { backgroundColor: colors.warningSurface, borderColor: colors.warningBorder },
  hidden: { backgroundColor: colors.canvasSunk, borderColor: colors.lineStrong },
  removed: { backgroundColor: colors.errorSurface, borderColor: colors.errorBorder },
  text: { flex: 1, minWidth: 0 },
  title: { fontFamily: fonts.bold, color: colors.ink },
  liveTitle: { color: colors.successText },
  reviewTitle: { color: colors.warningText },
  removedTitle: { color: colors.errorText },
  body: { color: colors.inkSoft, lineHeight: 16 },
  liveBody: { color: colors.successText },
  reviewBody: { color: colors.warningText },
  removedBody: { color: colors.errorText },
  action: { fontFamily: fonts.extrabold, color: colors.caramel, paddingTop: 2 },
});
