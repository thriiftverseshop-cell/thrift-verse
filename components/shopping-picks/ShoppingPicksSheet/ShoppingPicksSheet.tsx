import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts } from "@/constants/tokens";
import { useShoppingPreferences } from "@/hooks/useShoppingPreferences";
import { Events, track } from "@/lib/analytics/events";
import { effectivePicks, NO_PICKS, type ShoppingPicks } from "@/lib/shopping-preferences";
import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { ShoppingPicksForm } from "../ShoppingPicksForm";
import type { ShoppingPicksSheetProps } from "./ShoppingPicksSheet.types";

/**
 * Home's picker for "Picked for you" — opened from the "· Clothing · M"
 * label in its header, and once by itself after sign-in. Mounted only while
 * open, so each open starts from the saved picks.
 */
export function ShoppingPicksSheet({ first, onClose }: ShoppingPicksSheetProps) {
  const { preferences, save } = useShoppingPreferences();
  const [draft, setDraft] = useState<ShoppingPicks>(preferences);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);

  const apply = async () => {
    setSaving(true);
    setError(false);
    const saved = await save(effectivePicks(draft));
    // Not on skip (close), which saves the old picks only to stop asking.
    if (saved) track(Events.PICKED_FOR_YOU_SET);
    setSaving(false);
    if (saved) onClose();
    else setError(true);
  };

  const close = () => {
    if (saving) return;
    // Dismissing the first ask is a skip: keep what they had, stop asking.
    if (first) save(effectivePicks(preferences));
    onClose();
  };

  return (
    <BottomSheet
      visible
      onClose={close}
      title="What do you like?"
      subtitle="Picked for you shows these first."
      headerRight={
        <Pressable onPress={() => setDraft(NO_PICKS)} hitSlop={10} accessibilityRole="button">
          {/* label = 13/18 */}
          <Typography variation="label" style={styles.reset}>
            Reset
          </Typography>
        </Pressable>
      }
      footer={
        <View style={styles.footer}>
          {error ? (
            // caption = 12/16
            <Typography variation="caption" style={styles.error} accessibilityRole="alert">
              {"Couldn't save your picks. Check your connection and try again."}
            </Typography>
          ) : null}
          <Button size="hero" label="Show my picks" onPress={apply} isLoading={saving} disabled={saving} />
        </View>
      }
    >
      <ShoppingPicksForm picks={draft} onChange={setDraft} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  reset: { fontFamily: fonts.extrabold, color: colors.caramel },
  footer: { gap: 10 },
  error: { color: colors.error, textAlign: "center" },
});
