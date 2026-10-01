import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { FormSectionProps } from "./FormSection.types";

/** A titled group of form fields — caps label, optional hint, then the fields. */
export function FormSection({ label, hint, children }: FormSectionProps) {
  return (
    <View style={styles.section}>
      {/* overline = 11/14 caps · caption = 12/16 */}
      <Typography variation="overline" style={styles.label} accessibilityRole="header">
        {label}
      </Typography>
      {hint ? (
        <Typography variation="caption" style={styles.hint}>
          {hint}
        </Typography>
      ) : null}
      <View style={styles.fields}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 4, marginTop: spacing.xs },
  label: { color: colors.inkFaint, paddingHorizontal: 6 },
  hint: { fontFamily: fonts.medium, color: colors.inkSoft, paddingHorizontal: 6 },
  fields: { gap: 12, marginTop: 8 },
});
