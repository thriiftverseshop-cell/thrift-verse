import { LineIcon, RingMark } from "@/components/_atomic/atoms";
import { BackTopBar } from "@/components/_atomic/molecules";
import { CLOSET_TAB_BAR_HEIGHT } from "@/components/navigation/ClosetTabBar";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius, spacing } from "@/constants/tokens";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Pressable, ScrollView, StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { GuestAuthSheet } from "../GuestAuthSheet";
import type { GuestGateProps, GuestPerk } from "./GuestGate.types";

// Only things the app actually does today.
const PERKS: GuestPerk[] = [
  { icon: "heart", label: "Save finds and come back to them" },
  { icon: "package", label: "Track every order in one place" },
  { icon: "coins", label: "Earn Thrift Coins when you buy" },
  { icon: "tag", label: "List your own pieces in a minute" },
];

/**
 * Shown in place of an account-only screen while browsing as a guest: what an
 * account unlocks, one way in (the Flow 00 sign-in sheet), and a way back to
 * the clothes.
 */
export function GuestGate({ title, description, icon = "user", perks = PERKS, onBack, returnTo, tabBar }: GuestGateProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [sheetOpen, setSheetOpen] = useState(false);
  const bottom = insets.bottom + spacing.lg + (tabBar ? CLOSET_TAB_BAR_HEIGHT : 0);

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      {onBack ? <BackTopBar title="" onBack={onBack} /> : null}

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: bottom }]} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <RingMark icon={icon} />
          {/* h1 = 24/30 · body-sm = 15/21 */}
          <Typography variation="h1" style={styles.title} accessibilityRole="header">
            {title}
          </Typography>
          <Typography variation="body-sm" style={styles.description}>
            {description}
          </Typography>
        </View>

        <View style={styles.perks}>
          {perks.map((perk, index) => (
            <View key={perk.label} style={[styles.perk, index > 0 && styles.divider]}>
              <View style={styles.perkIcon}>
                <LineIcon name={perk.icon} size={16} color={colors.caramel} />
              </View>
              <Typography variation="body-sm" style={styles.perkLabel}>
                {perk.label}
              </Typography>
            </View>
          ))}
        </View>

        <View style={styles.actions}>
          <Button label="Sign in or create account" size="hero" onPress={() => setSheetOpen(true)} testID="guest-gate-sign-in" />
          <Pressable onPress={() => router.navigate("/(tabs)/explore")} hitSlop={8} accessibilityRole="link" style={styles.browse}>
            <Typography variation="label" style={styles.browseText}>
              Keep browsing
            </Typography>
          </Pressable>
        </View>
      </ScrollView>

      <GuestAuthSheet
        visible={sheetOpen}
        title="Good to see you"
        subtitle="Sign in to save finds, follow closets, and check out faster."
        returnTo={returnTo}
        onClose={() => setSheetOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  content: { flexGrow: 1, justifyContent: "center", gap: spacing.lg, paddingTop: spacing.lg, paddingHorizontal: spacing.gutter },
  hero: { alignItems: "center", gap: 6, paddingHorizontal: spacing.md },
  title: { marginTop: 26, textAlign: "center", fontFamily: fonts.extrabold, color: colors.ink },
  description: { textAlign: "center", color: colors.inkSoft },
  perks: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, paddingHorizontal: spacing.md },
  perk: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  divider: { borderTopWidth: 1, borderTopColor: colors.line },
  perkIcon: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: colors.tanWash },
  perkLabel: { flex: 1, color: colors.ink },
  actions: { gap: spacing.sm },
  browse: { alignSelf: "center", paddingVertical: spacing.sm },
  browseText: { fontFamily: fonts.bold, color: colors.caramel },
});
