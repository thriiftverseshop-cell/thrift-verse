import { EmptyState } from "@/components/_atomic/molecules";
import { Button } from "@/components/ui/Button";
import { colors, spacing } from "@/constants/tokens";
import React from "react";
import { StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { OfflineRetryProps } from "./OfflineRetry.types";

/**
 * Launch couldn't reach Thriftverse. The session is kept — nothing is decided
 * (sign-in, onboarding) until the network answers — so the only action is
 * trying again.
 */
export function OfflineRetry({ onRetry }: OfflineRetryProps) {
  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.body}>
        <EmptyState
          icon="refresh"
          title="Can't reach Thriftverse"
          description="Check your internet connection, then try again. You're still signed in."
        />
        <View style={styles.action}>
          <Button label="Try again" onPress={onRetry} noShadow />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  body: { flex: 1, justifyContent: "center", paddingHorizontal: spacing.lg },
  action: { marginTop: spacing.md },
});
