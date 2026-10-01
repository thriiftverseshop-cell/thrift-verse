import { Typography } from "@/components/ui/Typography";
import { authorNoun, unnamedAuthor } from "@/lib/reel-copy";
import { alpha, colors, fonts, radius } from "@/constants/tokens";
import { getProfileImageUrl } from "@/lib/storage-helpers";
import { Image } from "expo-image";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { ReelMetaProps } from "./ReelMeta.types";

/**
 * Author row and caption over the video (Flow 04 V1). The caption is a door:
 * one line of it here, and tapping opens the details sheet with all of it —
 * captions get long and the video keeps playing behind the sheet.
 *
 * The author is the closet's name over its @username, the same pair the
 * details sheet shows. A closet with only one of the two gets a single line
 * rather than the same thing twice.
 */
export function ReelMeta({
  author,
  caption,
  following,
  isMine,
  onOpenAuthor,
  onFollow,
  onOpenDetails,
}: ReelMetaProps) {
  const handle = author.username ? `@${author.username}` : null;
  const name = author.name?.trim() || handle || unnamedAuthor(authorNoun(author));
  // Only a second line when there's something different to put on it.
  const secondLine = name === handle ? null : handle;

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <View style={styles.who} pointerEvents="box-none">
        <Pressable
          onPress={onOpenAuthor}
          accessibilityRole="button"
          accessibilityLabel={secondLine ? `Visit ${name}, ${secondLine}` : `Visit ${name}`}
          style={styles.whoTap}
        >
          <Image
            source={{ uri: author.avatar ? getProfileImageUrl(author.avatar) : undefined }}
            style={styles.avatar}
            contentFit="cover"
          />
          <View style={styles.names}>
            {/* body-xs = 13/18 · caption = 12/16 */}
            <Typography variation="body-xs" style={styles.name} numberOfLines={1}>
              {name}
            </Typography>
            {secondLine ? (
              <Typography variation="caption" style={styles.handle} numberOfLines={1}>
                {secondLine}
              </Typography>
            ) : null}
          </View>
        </Pressable>

        {isMine ? null : (
          <Pressable onPress={onFollow} accessibilityRole="button" hitSlop={6}>
            <View style={[styles.follow, following && styles.followOn]}>
              <Typography variation="caption" style={styles.followText}>
                {following ? "Following" : "Follow"}
              </Typography>
            </View>
          </Pressable>
        )}
      </View>

      {caption ? (
        <Pressable onPress={onOpenDetails} accessibilityRole="button" accessibilityLabel="Read the full caption and see every item">
          <Typography variation="caption" style={styles.caption} numberOfLines={2}>
            {caption}
            <Typography variation="caption" style={styles.more}>
              {"  more"}
            </Typography>
          </Typography>
        </Pressable>
      ) : (
        <Pressable onPress={onOpenDetails} accessibilityRole="button">
          <Typography variation="caption" style={styles.more}>
            See the items in this reel
          </Typography>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  who: { flexDirection: "row", alignItems: "center", gap: 8 },
  whoTap: { flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1 },
  // 36pt, up from 30, so it stands level with two lines of text.
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: alpha(colors.white, 0.7),
    backgroundColor: colors.inkLift,
  },
  names: { flexShrink: 1, minWidth: 0 },
  name: {
    color: colors.white,
    fontFamily: fonts.bold,
    textShadowColor: alpha(colors.ink, 0.6),
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  // Quieter than the name, but still legible over a pale frame.
  handle: {
    color: alpha(colors.white, 0.82),
    fontFamily: fonts.medium,
    textShadowColor: alpha(colors.ink, 0.6),
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  follow: {
    height: 24,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    borderWidth: 1.2,
    borderColor: alpha(colors.white, 0.8),
    alignItems: "center",
    justifyContent: "center",
  },
  followOn: { borderColor: alpha(colors.white, 0.45) },
  followText: { color: colors.white, fontFamily: fonts.bold },
  caption: {
    color: colors.white,
    lineHeight: 17,
    textShadowColor: alpha(colors.ink, 0.6),
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  more: { color: colors.white, fontFamily: fonts.bold },
});
