import { BackTopBar } from "@/components/_atomic/molecules";
import { colors, spacing } from "@/constants/tokens";
import { useRouter } from "expo-router";
import React from "react";
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StatusBar, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { SettingsPageProps } from "./SettingsPage.types";

/**
 * Shared chrome for the screens behind the Settings gear: back disc, centred
 * title, a scrolling body that stays above the keyboard, and one docked action.
 */
export function SettingsPage({ title, right, dock, onRefresh, refreshing = false, scrollRef, children }: SettingsPageProps) {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <BackTopBar title={title} onBack={() => router.back()} right={right} />
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          ref={scrollRef}
          style={styles.fill}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.ink} /> : undefined}
        >
          {children}
        </ScrollView>
        {dock}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Flow 01 sits on white; the rest of the app uses canvas.
  screen: { flex: 1, backgroundColor: colors.white },
  fill: { flex: 1 },
  content: { gap: 12, paddingTop: spacing.md, paddingHorizontal: spacing.gutter, paddingBottom: spacing.lg },
});
