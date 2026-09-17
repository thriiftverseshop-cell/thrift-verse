import { LineIcon } from "@/components/_atomic/atoms";
import { colors, iconSizes } from "@/constants/tokens";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";

interface Props {
  saved: boolean;
  onPress: () => void;
}

/**
 * Heart in the product page header, beside Share — outline, or amber-filled
 * once saved. Same saved list as the hearts on Home, Explore and Profile.
 * Styling lives on the inner View: NativeWind drops a Pressable style function.
 */
export function ProductSaveButton({ saved, onPress }: Props) {
  const tint = saved ? colors.amber : colors.ink;

  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={saved ? "Remove from saved" : "Save"}
      accessibilityState={{ selected: saved }}
    >
      {({ pressed }) => (
        <View style={[styles.button, pressed && styles.pressed]}>
          <LineIcon name="heart" size={iconSizes.md} color={tint} fill={saved ? tint : "none"} strokeWidth={2} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  pressed: { transform: [{ scale: 0.92 }] },
});
