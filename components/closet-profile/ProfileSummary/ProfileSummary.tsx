import { LineIcon, ProfileAvatar } from "@/components/_atomic/atoms";
import { CopyChip } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius, spacing } from "@/constants/tokens";
import { formatCount } from "@/lib/format-count";
import React, { useState } from "react";
import { Pressable, StyleSheet, View, type TextLayoutEvent } from "react-native";
import type { ProfileSummaryProps, ProfileSummaryStat } from "./ProfileSummary.types";

/** The bio folds to this many lines, ending in "… more". */
const BIO_LINES = 3;
/** Characters taken off the last folded line to make room for "… more". */
const MORE_ROOM = 8;

/**
 * Who a closet is, Instagram-style — shared by your own Profile tab and
 * someone else's closet so both read the same:
 * - avatar with up to four stats beside it;
 * - name, then the role as a tan tag (verified check, "Follows you");
 * - the bio folded to three lines with "… more";
 * - the city and the closet link (tap to copy).
 * The owner passes onAddBio / onAddCity, so an empty bio or city becomes a
 * faint prompt; visitors just see nothing there. The screens add their own
 * top bar and buttons around it.
 */
export function ProfileSummary({
  name,
  roleLabel,
  verified = false,
  followsYou = false,
  avatarUri,
  completion = null,
  onPressAvatar,
  avatarLabel,
  stats,
  bio,
  onAddBio,
  city,
  onAddCity,
  link,
  onLinkCopied,
  linkRef,
}: ProfileSummaryProps) {
  const bioText = bio?.trim();
  const avatar = <ProfileAvatar uri={avatarUri} name={name} size={80} completion={completion} />;
  const showCity = !!city || !!onAddCity;

  return (
    <View>
      <View style={styles.identity}>
        {onPressAvatar ? (
          <Pressable onPress={onPressAvatar} accessibilityRole="button" accessibilityLabel={avatarLabel}>
            {({ pressed }) => <View style={pressed && styles.pressed}>{avatar}</View>}
          </Pressable>
        ) : (
          avatar
        )}
        <View style={styles.stats}>
          {stats.map((stat) => (
            <Stat key={stat.label} {...stat} />
          ))}
        </View>
      </View>

      <View style={styles.about}>
        <View style={styles.nameRow}>
          {/* h4 = 16/22 */}
          <Typography variation="h4" style={styles.name} numberOfLines={1}>
            {name}
          </Typography>
          {verified ? (
            <View style={styles.verified} accessibilityLabel="Verified seller">
              <LineIcon name="check" size={10} color={colors.white} strokeWidth={3} />
            </View>
          ) : null}
          <Tag label={roleLabel} />
          {followsYou ? <Tag label="Follows you" quiet /> : null}
        </View>

        {bioText ? (
          <Bio text={bioText} />
        ) : onAddBio ? (
          <Prompt label="+ Add a bio — tell buyers your style and sizes" onPress={onAddBio} />
        ) : null}

        {showCity || link ? (
          <View style={styles.meta}>
            {showCity ? (
              <View style={styles.metaItem}>
                <LineIcon name="pin" size={14} color={colors.inkFaint} strokeWidth={2} />
                {city ? (
                  // label = 13/18
                  <Typography variation="label" style={styles.metaText} numberOfLines={1}>
                    {city}
                  </Typography>
                ) : (
                  <Prompt label="Add your city" onPress={onAddCity!} small />
                )}
              </View>
            ) : null}
            {link ? (
              <View ref={linkRef} collapsable={false} style={styles.metaLink}>
                <CopyChip
                  variant="inline"
                  label="Closet link"
                  value={link.displayUrl}
                  copyValue={link.url}
                  onCopied={onLinkCopied}
                />
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** One stat beside the avatar: the number over its name. */
function Stat({ value, label, onPress }: ProfileSummaryStat) {
  const count = formatCount(value ?? 0);
  const body = (pressed: boolean) => (
    <View style={[styles.stat, pressed && styles.pressed]}>
      {/* h3 = 17/24 · caption = 12/16 */}
      <Typography variation="h3" style={styles.statValue} numberOfLines={1}>
        {count}
      </Typography>
      <Typography variation="caption" style={styles.statLabel} numberOfLines={1}>
        {label}
      </Typography>
    </View>
  );

  return onPress ? (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      style={styles.statCell}
      accessibilityRole="button"
      accessibilityLabel={`${count} ${label}`}
    >
      {({ pressed }) => body(pressed)}
    </Pressable>
  ) : (
    <View style={styles.statCell} accessible accessibilityLabel={`${count} ${label}`}>
      {body(false)}
    </View>
  );
}

/** Small pill after the name — tan for the role, grey for "Follows you". */
function Tag({ label, quiet = false }: { label: string; quiet?: boolean }) {
  return (
    <View style={[styles.tag, quiet && styles.tagQuiet]}>
      {/* caption = 12/16 */}
      <Typography variation="caption" style={[styles.tagText, quiet && styles.tagTextQuiet]} numberOfLines={1}>
        {label}
      </Typography>
    </View>
  );
}

/**
 * The bio, folded to three lines with "… more" on the end; tapping opens it
 * all, ending in "less", and tapping again folds it. A hidden copy measures the full text, so "more" only
 * shows when something is actually cut.
 */
function Bio({ text }: { text: string }) {
  const [lines, setLines] = useState<TextLayoutEvent["nativeEvent"]["lines"] | null>(null);
  const [open, setOpen] = useState(false);
  const folds = !!lines && lines.length > BIO_LINES;

  let shown = text;
  if (folds && !open) {
    const kept = lines!.slice(0, BIO_LINES).map((line) => line.text).join("");
    shown = kept.slice(0, Math.max(0, kept.length - MORE_ROOM)).trimEnd();
  }

  return (
    <View>
      {/* Measures the whole bio at full width; never seen. */}
      <Typography
        variation="body-sm"
        style={[styles.bioText, styles.measure]}
        onTextLayout={(event) => setLines(event.nativeEvent.lines)}
        aria-hidden
        importantForAccessibility="no-hide-descendants"
      >
        {text}
      </Typography>
      <Pressable
        onPress={folds ? () => setOpen((value) => !value) : undefined}
        disabled={!folds}
        accessibilityLabel={text}
        accessibilityHint={folds ? (open ? "Folds the bio" : "Shows the whole bio") : undefined}
      >
        {/* body-sm = 15/21 */}
        <Typography variation="body-sm" style={styles.bioText}>
          {shown}
          {folds ? (
            <Typography variation="body-sm" style={styles.more}>
              {open ? "  less" : "… more"}
            </Typography>
          ) : null}
        </Typography>
      </Pressable>
    </View>
  );
}

/** Faint "add this" text for the owner's empty bio or city. */
function Prompt({ label, onPress, small = false }: { label: string; onPress: () => void; small?: boolean }) {
  return (
    <Pressable onPress={onPress} hitSlop={6} accessibilityRole="button" accessibilityLabel={label.replace(/^\+ /, "")}>
      {({ pressed }) => (
        <Typography
          variation={small ? "label" : "body-sm"}
          style={[styles.prompt, pressed && styles.pressed]}
          numberOfLines={1}
        >
          {label}
        </Typography>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  identity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 10,
    paddingHorizontal: spacing.gutter,
  },
  pressed: { opacity: 0.6 },
  stats: { flex: 1, flexDirection: "row" },
  statCell: { flex: 1 },
  stat: { alignItems: "center" },
  statValue: { fontFamily: fonts.extrabold, color: colors.ink, fontVariant: ["tabular-nums"] },
  statLabel: { fontFamily: fonts.medium, color: colors.inkSoft },
  about: { gap: 6, paddingTop: 12, paddingHorizontal: spacing.gutter },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: { flexShrink: 1, fontFamily: fonts.extrabold, color: colors.ink },
  verified: {
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.amber,
  },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.tanWash,
  },
  tagQuiet: { backgroundColor: colors.canvasSunk },
  tagText: { fontFamily: fonts.semibold, color: colors.caramel },
  tagTextQuiet: { color: colors.inkSoft },
  bioText: { color: colors.ink },
  measure: { position: "absolute", left: 0, right: 0, opacity: 0 },
  more: { fontFamily: fonts.semibold, color: colors.inkFaint },
  prompt: { fontFamily: fonts.medium, color: colors.inkFaint },
  meta: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 14, rowGap: 4 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  metaText: { fontFamily: fonts.medium, color: colors.inkSoft },
  metaLink: { flexShrink: 1 },
});
