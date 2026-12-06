import { Input } from "@/components/ui/Input";
import { Typography } from "@/components/ui/Typography";
import { colors } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { PriceRangeFieldsProps } from "./PriceRangeFields.types";

/** Digits only → number, empty → null. */
function parseAmount(text: string): number | null {
  const digits = text.replace(/[^0-9]/g, "");
  return digits ? Number(digits) : null;
}

/** Side-by-side Min / Max rupee inputs. */
export function PriceRangeFields({ min, max, onChange, minPlaceholder = "0", maxPlaceholder = "Any" }: PriceRangeFieldsProps) {
  const prefix = (label: string) => (
    <Typography variation="body-sm" style={styles.prefix}>
      {label}
    </Typography>
  );

  return (
    <View style={styles.row}>
      {/* The flex sits on a wrapper: Input's containerStyle styles the inner
          pill, so flex there left each field content-width and the typed
          value squeezed out of sight. */}
      <View style={styles.field}>
        <Input
          leftIcon={prefix("Min Rs")}
          placeholder={minPlaceholder}
          keyboardType="number-pad"
          value={min === null ? "" : String(min)}
          onChangeText={(text) => onChange({ min: parseAmount(text), max })}
          accessibilityLabel="Minimum price in rupees"
        />
      </View>
      <View style={styles.field}>
        <Input
          leftIcon={prefix("Max Rs")}
          placeholder={maxPlaceholder}
          keyboardType="number-pad"
          value={max === null ? "" : String(max)}
          onChangeText={(text) => onChange({ min, max: parseAmount(text) })}
          accessibilityLabel="Maximum price in rupees"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 10,
  },
  field: {
    flex: 1,
  },
  prefix: {
    color: colors.inkFaint,
  },
});
