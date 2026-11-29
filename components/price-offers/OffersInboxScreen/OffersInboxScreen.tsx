import { BackTopBar } from "@/components/_atomic/molecules";
import { GuestGate } from "@/components/guest/GuestGate";
import { colors, spacing } from "@/constants/tokens";
import { useAuth } from "@/contexts/AuthContext";
import { useIsClosetLayout } from "@/hooks/useIsClosetLayout";
import { useRouter } from "expo-router";
import React from "react";
import { StatusBar, StyleSheet } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { OffersInbox } from "../OffersInbox";
import type { OffersInboxScreenProps } from "./OffersInboxScreen.types";

/**
 * Offers (`/offers`): every negotiation I'm in. Closets both buy and sell, so
 * they get Received and Sent; stores only sell, so they get Received alone.
 * Opened from Orders (stores), My Orders (closets) and offer notifications.
 */
export function OffersInboxScreen({ initialTab }: OffersInboxScreenProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isGuest } = useAuth();
  const isCloset = useIsClosetLayout();

  if (isGuest) {
    return (
      <GuestGate
        title="Sign in to see your offers"
        description="Offers you make and offers on your listings show up here."
        icon="tag"
        onBack={() => router.back()}
        returnTo="/offers"
      />
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <BackTopBar title="Offers" onBack={() => router.back()} />
      <OffersInbox
        showSent={isCloset}
        initialRole={initialTab === "sent" ? "buyer" : "seller"}
        bottomPadding={insets.bottom + spacing.lg}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Flow 01 sits on white; the rest of the app uses canvas.
  screen: { flex: 1, backgroundColor: colors.white },
});
