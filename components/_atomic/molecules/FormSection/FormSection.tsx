import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { FormSectionProps } from "./FormSection.types";

/**
 * A group of form fields — an optional caps label, optional hint, then the
 * fields. Leave the label off when the fields' own labels say it all.
 */
export function FormSection({ label, hint, children }: FormSectionProps) {
  const hasHeading = !!label || !!hint;
  return (
    <View style={styles.section}>
      {/* overline = 11/14 caps · caption = 12/16 */}
      {label ? (
        <Typography variation="overline" style={styles.label} accessibilityRole="header">
          {label}
        </Typography>
      ) : null}
      {hint ? (
        <Typography variation="caption" style={styles.hint}>
          {hint}
        </Typography>
      ) : null}
      <View style={[styles.fields, !hasHeading && styles.fieldsOnly]}>{children}</View>
    </View>
  );
}

// Label and hint start on the same edge as the field labels below them
// (Input / Textarea labels have no inset), so a section reads as one column.
const styles = StyleSheet.create({
  section: { gap: 4, marginTop: spacing.xs },
  label: { color: colors.inkFaint },
  hint: { fontFamily: fonts.medium, color: colors.inkSoft },
  fields: { gap: 12, marginTop: 8 },
  // No heading above, so no gap for one.
  fieldsOnly: { marginTop: 0 },
});
