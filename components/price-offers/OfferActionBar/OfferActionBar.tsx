import { InfoBox } from "@/components/atoms/InfoBox";
import { Button, type ButtonVariant } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { colors, spacing } from "@/constants/tokens";
import type { PriceOfferAction } from "@/lib/price-offer-rules";
import React from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { OfferActionBarProps } from "./OfferActionBar.types";

const BUTTONS: Record<PriceOfferAction, { label: string; variant: ButtonVariant }> = {
  reject: { label: "Decline", variant: "secondary" },
  withdraw: { label: "Withdraw offer", variant: "secondary" },
  counter: { label: "Counter", variant: "secondary" },
  accept: { label: "Accept", variant: "primary" },
  buy: { label: "Buy now", variant: "primary" },
};

/**
 * The thread's docked buttons — the only way to answer an offer (there's no
 * text box). Which buttons show is decided by allowedActions alone; the
 * screen leaves the bar out when there are none.
 */
export function OfferActionBar({ actions, busy, onAction, buyLabel, hint, error }: OfferActionBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
      {error ? <InfoBox type="error" message={error} /> : null}
      {hint ? (
        <Typography variation="caption" style={styles.hint}>
          {hint}
        </Typography>
      ) : null}
      <View style={styles.row}>
        {actions.map((action) => {
          const button = BUTTONS[action];
          return (
            <View key={action} style={styles.slot}>
              <Button
                label={action === "buy" && buyLabel ? buyLabel : button.label}
                variant={button.variant}
                size="hero"
                style={styles.button}
                onPress={() => onAction(action)}
                isLoading={busy === action}
                disabled={busy !== null && busy !== action}
                noShadow
              />
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    gap: 10,
    paddingTop: 12,
    paddingHorizontal: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.white,
  },
  hint: { textAlign: "center", color: colors.inkFaint },
  row: { flexDirection: "row", gap: spacing.sm },
  slot: { flex: 1 },
  // Three buttons share a phone's width; the default 24pt sides clip "Decline".
  button: { paddingHorizontal: 12 },
});
