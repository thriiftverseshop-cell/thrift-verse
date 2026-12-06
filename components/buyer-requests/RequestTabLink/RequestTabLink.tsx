import { LineIcon } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import { requestFormHref } from "@/lib/buyer-requests";
import { useRouter } from "expo-router";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { RequestTabLinkProps } from "./RequestTabLink.types";

/**
 * The slim "Can't find it? Request it" bar under Explore's search tabs, so the
 * way to the request form is there on every tab, not only at the bottom of
 * the results. A bar of its own rather than a fifth tab: All · Products ·
 * Stores · Reels already fill a small phone's width.
 */
export function RequestTabLink({ source, query }: RequestTabLinkProps) {
  const router = useRouter();
  const open = () => router.push(requestFormHref({ source, query }) as never);

  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel="Can't find it? Make a request"
    >
      {({ pressed }) => (
        <View style={[styles.bar, pressed && styles.pressed]}>
          <Typography style={styles.emoji}>🤷</Typography>
          {/* label = 13/18 */}
          <Typography variation="label" style={styles.text} numberOfLines={1}>
            {"Can't find what you want?"}
          </Typography>
          <View style={styles.action}>
            <Typography variation="label" style={styles.actionText}>
              Request it
            </Typography>
            <LineIcon name="chevron-right" size={14} color={colors.caramel} strokeWidth={2.4} />
          </View>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 40,
    paddingHorizontal: spacing.gutter + 4,
    backgroundColor: colors.tanWash,
    borderBottomWidth: 1,
    borderBottomColor: colors.tanLine,
  },
  pressed: { opacity: 0.8 },
  emoji: { fontSize: 16, lineHeight: 20 },
  text: { flex: 1, fontFamily: fonts.semibold, color: colors.ink },
  action: { flexDirection: "row", alignItems: "center", gap: 2 },
  actionText: { fontFamily: fonts.bold, color: colors.caramel },
});
