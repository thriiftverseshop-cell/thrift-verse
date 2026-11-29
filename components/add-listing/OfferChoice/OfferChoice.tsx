import { LineIcon } from "@/components/_atomic/atoms";
import { CheckList } from "@/components/_atomic/molecules";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius, spacing } from "@/constants/tokens";
import { openToOffersHint } from "@/lib/accepts-offers";
import React, { useState } from "react";
import { Pressable, StyleSheet, Switch, View } from "react-native";
import type { OfferChoiceProps } from "./OfferChoice.types";

const HOW_OFFERS_WORK = [
  { label: "Buyers send you an offer — at least 50% of your price." },
  { label: "You accept, decline or counter once. You have 24 hours to reply." },
  { label: "After your counter the buyer can counter once more; then you accept or decline." },
  { label: "An accepted price is only for that buyer, for one piece, for 48 hours. Everyone else still sees your price." },
  { label: "If someone else buys first, the offer ends." },
];

/**
 * Make an offer — the seller's choice under the price on add and edit
 * listing: a card with a switch (off = fixed price), and an info button that
 * explains how offers work.
 */
export function OfferChoice({ value, onChange, price }: OfferChoiceProps) {
  const [infoOpen, setInfoOpen] = useState(false);

  return (
    <>
      <Pressable
        onPress={() => onChange(!value)}
        accessibilityRole="switch"
        accessibilityState={{ checked: value }}
        accessibilityLabel="Open to offers"
      >
        {({ pressed }) => (
          <View style={[styles.card, value && styles.cardOn, pressed && styles.pressed]}>
            <View style={styles.icon}>
              <LineIcon name="tag" size={20} color={colors.ink} />
            </View>
            <View style={styles.copy}>
              <View style={styles.titleRow}>
                {/* h5 = 15/21 · caption = 12/16 */}
                <Typography variation="h5" style={styles.title}>
                  Open to offers
                </Typography>
                <Pressable
                  onPress={() => setInfoOpen(true)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel="How offers work"
                >
                  <LineIcon name="info" size={18} color={colors.inkFaint} />
                </Pressable>
              </View>
              <Typography variation="caption" style={styles.subtitle}>
                {value ? openToOffersHint(price) : "Off — buyers pay the price you set."}
              </Typography>
            </View>
            <Switch
              value={value}
              onValueChange={onChange}
              accessibilityLabel="Open to offers"
              trackColor={{ false: colors.lineStrong, true: colors.ink }}
              thumbColor={colors.white}
              ios_backgroundColor={colors.lineStrong}
            />
          </View>
        )}
      </Pressable>

      <BottomSheet
        visible={infoOpen}
        onClose={() => setInfoOpen(false)}
        title="How offers work"
        subtitle="Let buyers bargain, without lowering the price for everyone."
        icon={<LineIcon name="tag" size={20} color={colors.ink} />}
        footer={<Button label="Got it" onPress={() => setInfoOpen(false)} />}
      >
        <View style={styles.sheet}>
          <CheckList items={HOW_OFFERS_WORK} />
          <Typography variation="caption" style={styles.sheetNote}>
            Offers happen in the app only — the website always shows your price. Leave this off to keep a fixed price.
          </Typography>
        </View>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    // Same inset as RadioCard and the app's other form cards.
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    borderRadius: radius.card,
    backgroundColor: colors.white,
  },
  cardOn: { borderColor: colors.ink },
  pressed: { backgroundColor: colors.canvas },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.canvas,
  },
  copy: { flex: 1, gap: 2 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 31 },
  title: { fontFamily: fonts.bold, color: colors.ink },
  subtitle: { color: colors.inkFaint },
  sheet: { gap: spacing.md, paddingBottom: spacing.sm },
  sheetNote: { color: colors.inkFaint },
});
