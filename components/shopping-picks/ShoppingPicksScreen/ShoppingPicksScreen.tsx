import { BackTopBar } from "@/components/_atomic/molecules";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { colors, spacing } from "@/constants/tokens";
import { useShoppingPreferences } from "@/hooks/useShoppingPreferences";
import { Events, track } from "@/lib/analytics/events";
import { effectivePicks, type ShoppingPicks } from "@/lib/shopping-preferences";
import React, { useEffect, useRef, useState } from "react";
import { ScrollView, StatusBar, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { ShoppingPicksForm } from "../ShoppingPicksForm";
import type { ShoppingPicksScreenProps } from "./ShoppingPicksScreen.types";

/**
 * Settings › Shopping picks — the same form as Home's sheet, as a screen.
 */
export function ShoppingPicksScreen({ onDone }: ShoppingPicksScreenProps) {
  const insets = useSafeAreaInsets();
  const { preferences, ready, save } = useShoppingPreferences();
  const [picks, setPicks] = useState<ShoppingPicks>(preferences);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  // The device copy can load a beat after mount; start from it once it's in.
  const seeded = useRef(false);
  useEffect(() => {
    if (!ready || seeded.current) return;
    seeded.current = true;
    setPicks(preferences);
  }, [ready, preferences]);

  const finish = async () => {
    setSaving(true);
    setError(false);
    const saved = await save(effectivePicks(picks));
    if (saved) track(Events.PICKED_FOR_YOU_SET);
    setSaving(false);
    if (saved) onDone();
    else setError(true);
  };

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <BackTopBar title="Shopping picks" onBack={onDone} />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* body-sm = 15/21 */}
        <Typography variation="body-sm" style={styles.subtitle}>
          {"Picked for you on Home shows these first."}
        </Typography>
        <ShoppingPicksForm picks={picks} onChange={setPicks} />
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
        {error ? (
          // caption = 12/16
          <Typography variation="caption" style={styles.error} accessibilityRole="alert">
            {"Couldn't save your picks. Check your connection and try again."}
          </Typography>
        ) : null}
        <Button label="Save" size="hero" fullWidth onPress={finish} isLoading={saving} disabled={saving} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Flow 01 sits on white; the rest of the app uses canvas.
  screen: { flex: 1, backgroundColor: colors.white },
  content: { paddingHorizontal: spacing.gutter, paddingTop: spacing.md, paddingBottom: spacing.lg },
  subtitle: { color: colors.inkSoft },
  footer: {
    gap: 10,
    paddingTop: 12,
    paddingHorizontal: spacing.gutter,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    backgroundColor: colors.white,
  },
  error: { color: colors.error, textAlign: "center" },
});
