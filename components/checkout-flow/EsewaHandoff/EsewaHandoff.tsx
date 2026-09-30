import { WaitingDots } from "@/components/_atomic/atoms";
import { CircleIconButton, OutlinePillButton } from "@/components/_atomic/molecules";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, shadows, spacing } from "@/constants/tokens";
import { formatRupees } from "@/lib/format-currency";
import React from "react";
import { ActivityIndicator, StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { EsewaHandoffProps } from "./EsewaHandoff.types";

const COPY = {
  booking: { title: "Opening eSewa…", body: "Setting up your payment. This takes a second." },
  waiting: { title: "Finish your payment in eSewa", body: "We've opened the eSewa app. Complete the payment there and we'll bring you right back." },
  error: { title: "Couldn't start the payment", body: "" },
};

/**
 * eSewa hand-off (Flow 03 E). It's app-to-app, not a web page: the screen
 * states the contract — amount, "we'll bring you right back" — and offers
 * only "I've completed payment" and "Open eSewa again".
 */
export function EsewaHandoff({ phase, amount, errorMessage, onClose, onConfirm, onReopen, onRetry }: EsewaHandoffProps) {
  const copy = COPY[phase];

  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.top}>
        <CircleIconButton icon="close" onPress={onClose} accessibilityLabel="Cancel payment" />
      </View>

      <View style={styles.center}>
        <View style={styles.logo} accessibilityRole="image" accessibilityLabel="eSewa">
          {/* display = 36/42 */}
          <Typography variation="display" style={styles.logoText}>
            e
          </Typography>
        </View>
        {/* h1 = 24/30 · body-sm = 15/21 */}
        <Typography variation="h1" style={styles.title} accessibilityRole="header">
          {copy.title}
        </Typography>
        <Typography variation="body-sm" style={styles.body}>
          {phase === "error" ? errorMessage || "Please try again." : copy.body}
        </Typography>
        <View style={styles.progress}>
          {phase === "booking" ? <ActivityIndicator color={colors.esewa} /> : phase === "waiting" ? <WaitingDots /> : null}
        </View>
        {amount > 0 && phase !== "error" ? (
          <Typography variation="label" style={styles.amount}>
            Paying <Typography variation="label" style={styles.amountBold}>{formatRupees(amount)}</Typography> to Thriftverse
          </Typography>
        ) : null}
      </View>

      <View style={styles.actions}>
        {phase === "error" ? (
          <Button label="Try again" onPress={onRetry} noShadow />
        ) : (
          <>
            <Button label="I've completed payment" onPress={onConfirm} disabled={phase === "booking"} noShadow />
            <OutlinePillButton label="Open eSewa again" onPress={onReopen} />
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  top: { flexDirection: "row", justifyContent: "flex-end", paddingTop: spacing.sm, paddingHorizontal: spacing.gutter },
  center: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: spacing.section },
  logo: {
    width: 100,
    height: 100,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.esewa,
    boxShadow: shadows.L2,
  },
  logoText: { fontFamily: fonts.extrabold, color: colors.white },
  title: { marginTop: spacing.lg, textAlign: "center", fontFamily: fonts.extrabold, color: colors.ink },
  body: { marginTop: spacing.sm, maxWidth: 300, textAlign: "center", color: colors.inkSoft },
  progress: { height: 28, marginTop: spacing.lg, justifyContent: "center" },
  amount: { marginTop: spacing.xs, fontFamily: fonts.medium, color: colors.inkFaint },
  amountBold: { fontFamily: fonts.extrabold, color: colors.ink },
  actions: { gap: 10, paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
});
