import { RadioCard } from "@/components/_atomic/molecules";
import { BottomSheet } from "@/components/ui/BottomSheet";
import type { HomeMode } from "@/store";
import * as Haptics from "expo-haptics";
import React from "react";
import { Platform, StyleSheet, View } from "react-native";
import type { ViewModeSheetProps } from "./ViewModeSheet.types";

const OPTIONS: { value: HomeMode; title: string; subtitle: string }[] = [
  { value: "buyer", title: "Buyer view", subtitle: "Browse and shop from sellers" },
  { value: "seller", title: "Seller view", subtitle: "Your store dashboard, orders and payouts" },
];

/**
 * Store accounts' Buyer/Seller switch in Flow 01 style — the closet-layout
 * counterpart of the store dashboard's ViewSwitcher chip.
 */
export function ViewModeSheet({ visible, current, onSelect, onClose }: ViewModeSheetProps) {
  const choose = (mode: HomeMode) => {
    onClose();
    if (mode === current) return;
    if (Platform.OS === "ios") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onSelect(mode);
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Switch view">
      <View style={styles.options} accessibilityRole="radiogroup">
        {OPTIONS.map((option) => (
          <RadioCard
            key={option.value}
            title={option.title}
            subtitle={option.subtitle}
            selected={option.value === current}
            onPress={() => choose(option.value)}
          />
        ))}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  options: { gap: 10, paddingBottom: 8 },
});
