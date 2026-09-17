import { BackTopBar } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { colors, spacing } from "@/constants/tokens";
import React from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StatusBar, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { CheckoutFrameProps } from "./CheckoutFrame.types";

/**
 * Shared checkout chrome (Flow 03 B–D): back disc, centred title, "1 / 3",
 * a scrolling body that stays above the keyboard, and the docked action.
 */
export function CheckoutFrame({ title, step, onBack, dock, children }: CheckoutFrameProps) {
  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <BackTopBar
        title={title}
        onBack={onBack}
        right={
          step ? (
            // overline = 11/14 caps
            <Typography variation="overline" style={styles.step} accessibilityLabel={`Step ${step} of 3`}>
              {step} / 3
            </Typography>
          ) : undefined
        }
      />
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          style={styles.fill}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
        {dock}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Flow 03 sits on white.
  screen: { flex: 1, backgroundColor: colors.white },
  fill: { flex: 1 },
  step: { color: colors.inkFaint },
  content: { gap: spacing.md, paddingTop: spacing.md, paddingHorizontal: spacing.gutter, paddingBottom: spacing.lg },
});
