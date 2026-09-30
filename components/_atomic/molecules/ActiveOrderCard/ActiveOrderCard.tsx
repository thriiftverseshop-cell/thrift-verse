import { StatusBadge, ThumbStack } from "@/components/_atomic/atoms";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius, shadows, spacing } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { OutlinePillButton } from "../OutlinePillButton";
import { ProgressSteps } from "../ProgressSteps";
import type { ActiveOrderCardProps } from "./ActiveOrderCard.types";

/**
 * An order still in motion (Flow 01 G/G2): code and status badge, item
 * photos with a title and one-line detail, the 4-step strip, then the next
 * action. Tapping the card opens the order. Styling lives on the inner View:
 * NativeWind drops a Pressable style function.
 */
export function ActiveOrderCard({ code, badge, thumbs, title, meta, steps, current, primary, secondary, onPress }: ActiveOrderCardProps) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}, ${badge.label}. ${meta}`}>
      {({ pressed }) => (
        <View style={[styles.card, pressed && styles.pressed]}>
          <View style={styles.top}>
            {/* label = 13/18 */}
            <Typography variation="label" style={styles.code} numberOfLines={1}>
              {code}
            </Typography>
            <StatusBadge label={badge.label} tone={badge.tone} />
          </View>

          <View style={styles.item}>
            <ThumbStack uris={thumbs} />
            <View style={styles.copy}>
              {/* h5 = 15/21 · caption = 12/16 */}
              <Typography variation="h5" style={styles.title} numberOfLines={1}>
                {title}
              </Typography>
              <Typography variation="caption" style={styles.meta} numberOfLines={2}>
                {meta}
              </Typography>
            </View>
          </View>

          <View style={styles.steps}>
            <ProgressSteps steps={steps} current={current} />
          </View>

          <View style={styles.actions}>
            <View style={styles.primary}>
              <Button label={primary.label} size="small" onPress={primary.onPress} noShadow />
            </View>
            {secondary ? <OutlinePillButton label={secondary.label} onPress={secondary.onPress} /> : null}
          </View>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: spacing.gutter,
    padding: 16,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    boxShadow: shadows.L1,
  },
  pressed: { backgroundColor: colors.canvas },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  code: { flexShrink: 1, fontFamily: fonts.bold, color: colors.inkSoft, letterSpacing: 0.4 },
  item: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12 },
  copy: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.bold, color: colors.ink },
  meta: { color: colors.inkFaint },
  steps: { marginTop: 14 },
  actions: { flexDirection: "row", gap: 10, marginTop: 14 },
  primary: { flex: 1 },
});
