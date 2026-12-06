import { SelectableChip } from "@/components/_atomic/molecules";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Typography } from "@/components/ui/Typography";
import { colors, spacing } from "@/constants/tokens";
import { isPendingSubcategory } from "@/lib/categories";
import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { SuggestNameForm } from "../SuggestNameForm";
import type { SubcategoryPickerProps } from "./SubcategoryPicker.types";

const WAITING_FOR_APPROVAL = "waiting for approval";

/**
 * Sub-category (071): one tap under the category on add and edit listing.
 * Tapping the picked chip again clears it. Renders nothing when the category
 * has none. With `onSuggest` (075) a last "Other…" chip lets the seller type
 * one that isn't listed; it's theirs to use at once and shows "(waiting for
 * approval)" until an admin adds it for everyone.
 */
export function SubcategoryPicker({ options, value, onChange, error, hint, onSuggest }: SubcategoryPickerProps) {
  const [suggesting, setSuggesting] = useState(false);
  if (options.length === 0) return null;

  const picked = options.find((sub) => sub.id === value);
  const note =
    error ??
    (isPendingSubcategory(picked)
      ? "Buyers see this on your listing now. It joins the list for everyone once our team checks it."
      : hint);

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Sub-category">
      <Typography variation="h4" style={styles.label}>
        Sub-category
      </Typography>
      <View style={styles.chips}>
        {options.map((sub) => (
          <SelectableChip
            key={sub.id}
            size="sm"
            label={isPendingSubcategory(sub) ? `${sub.name} (${WAITING_FOR_APPROVAL})` : sub.name}
            selected={value === sub.id}
            onPress={() => onChange(value === sub.id ? null : sub.id)}
          />
        ))}
        {onSuggest ? (
          <SelectableChip
            size="sm"
            label="Other…"
            icon="plus"
            selected={false}
            onPress={() => setSuggesting(true)}
            accessibilityLabel="Other sub-category, type your own"
          />
        ) : null}
      </View>
      {note ? (
        <Typography variation="caption" style={[styles.note, error ? styles.error : null]}>
          {note}
        </Typography>
      ) : null}

      {onSuggest ? (
        <BottomSheet
          visible={suggesting}
          onClose={() => setSuggesting(false)}
          title="Add a sub-category"
          subtitle="Not in the list? Type what it is."
        >
          <SuggestNameForm
            kind="subcategory"
            label="Name the sub-category"
            placeholder="e.g. Hoodies"
            note="Your listing shows this name now. It joins the list for everyone once our team checks it."
            onSubmit={async (name) => {
              await onSuggest(name);
              setSuggesting(false);
            }}
          />
        </BottomSheet>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: spacing.sm, color: colors.ink },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  note: { marginTop: spacing.sm, color: colors.inkFaint },
  error: { color: colors.error },
});
