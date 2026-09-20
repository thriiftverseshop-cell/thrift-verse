import { LineIcon, ProfileAvatar, type LineIconName } from "@/components/_atomic/atoms";
import { ListGroup, ListRow } from "@/components/_atomic/molecules";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { authorNoun, reportPrivacyLine, unnamedAuthor, visitAuthorLabel } from "@/lib/reel-copy";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, iconSizes, radius, spacing } from "@/constants/tokens";
import { getProfileImageUrl } from "@/lib/storage-helpers";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { ReelOptionsSheetProps } from "./ReelOptionsSheet.types";

/**
 * The ⋯ menu (Flow 04 O6/V2).
 *
 * One menu, two audiences. The closet that posted the reel gets **Reel
 * details** — its views, taps and tools — and nobody else does, because those
 * are its own numbers. Everyone else gets **Report**, last and in red:
 * reachable, never inviting. It lives here because this is where people look
 * for it; the details sheet's quiet link stays as a second way in.
 *
 * Laid out the way the big video apps do it: whose reel this is, the everyday
 * actions as large tiles, and the rare one — Report — apart from them in the
 * app's own list row, with the anonymity promise right underneath.
 */
export function ReelOptionsSheet({
  visible,
  isMine,
  author,
  onClose,
  onOpenDetails,
  onShare,
  onSeeCloset,
  onReport,
}: ReelOptionsSheetProps) {
  const handle = author?.username ? `@${author.username}` : null;
  const noun = authorNoun(author);
  const name = author?.name || handle || unnamedAuthor(noun);
  const byline = [isMine ? handle : author?.name ? handle : null, author?.district]
    .filter(Boolean)
    .join(" · ");

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={styles.identity}>
        <ProfileAvatar
          uri={author?.avatar ? getProfileImageUrl(author.avatar) : null}
          name={name}
          size={48}
        />
        <View style={styles.identityText}>
          {/* h4 = 16/22 · label = 13/18 */}
          <Typography variation="h4" style={styles.name} numberOfLines={1} accessibilityRole="header">
            {isMine ? "Your reel" : name}
          </Typography>
          {byline ? (
            <Typography variation="label" style={styles.byline} numberOfLines={1}>
              {byline}
            </Typography>
          ) : null}
        </View>
      </View>

      <View style={styles.tiles}>
        {isMine ? <Tile icon="eye" label="Reel details" onPress={onOpenDetails} /> : null}
        <Tile icon="share" label="Share" onPress={onShare} />
        {isMine ? null : <Tile icon="store" label={visitAuthorLabel(noun)} onPress={onSeeCloset} />}
      </View>

      {isMine ? null : (
        <View style={styles.report}>
          <ListGroup>
            <ListRow icon="flag" label="Report this reel" tone="danger" onPress={onReport} />
          </ListGroup>
          <Typography variation="caption" style={styles.promise}>
            {reportPrivacyLine(handle, noun)}
          </Typography>
        </View>
      )}
    </BottomSheet>
  );
}

/** Styling lives on the inner View: NativeWind drops a Pressable style function. */
function Tile({ icon, label, onPress }: { icon: LineIconName; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.tileSlot} accessibilityRole="button" accessibilityLabel={label}>
      {({ pressed }) => (
        <View style={[styles.tile, pressed && styles.tilePressed]}>
          <View style={styles.tileDisc}>
            <LineIcon name={icon} size={iconSizes.md} color={colors.ink} />
          </View>
          {/* label = 13/18 */}
          <Typography variation="label" style={styles.tileLabel} numberOfLines={1}>
            {label}
          </Typography>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  identity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingBottom: spacing.md,
    marginBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  identityText: { flex: 1, minWidth: 0 },
  name: { fontFamily: fonts.extrabold, color: colors.ink },
  byline: { marginTop: 1, fontFamily: fonts.medium, color: colors.inkFaint },
  tiles: { flexDirection: "row", gap: 10 },
  tileSlot: { flex: 1 },
  tile: {
    alignItems: "center",
    gap: 10,
    paddingVertical: 18,
    paddingHorizontal: 8,
    borderRadius: radius.card,
    backgroundColor: colors.canvas,
  },
  tilePressed: { backgroundColor: colors.canvasSunk },
  // White on the canvas tile, so the glyph sits on a coin rather than floating.
  tileDisc: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  tileLabel: { fontFamily: fonts.bold, color: colors.ink },
  report: { marginTop: spacing.md },
  promise: { marginTop: 10, paddingHorizontal: 4, color: colors.inkFaint, lineHeight: 17 },
});
