import { OutlinePillButton } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { colors, controlHeights, fonts, radius, typeScale } from "@/constants/tokens";
import { formatRupees } from "@/lib/format-currency";
import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from "react-native";
import type { OfferCodeTicketProps } from "./OfferCodeTicket.types";

/**
 * The offer code as a dashed ticket (Flow 03 D): type a code and Apply, or
 * see "RIMA20 applied · 20% off · − Rs 300" with Remove.
 */
export function OfferCodeTicket({ applied, input, onInputChange, onApply, onRemove, loading, error, notice }: OfferCodeTicketProps) {
  if (applied) {
    const percent = applied.discountPercent != null ? `${applied.discountPercent}% off · ` : "";
    return (
      <View style={styles.ticket}>
        <View style={styles.copy}>
          {/* h5 = 15/21 · caption = 12/16 */}
          <Typography variation="h5" style={styles.code}>
            {applied.code} applied
          </Typography>
          <Typography variation="caption" style={styles.detail}>
            {percent}− {formatRupees(applied.discountAmount)}
          </Typography>
        </View>
        <OutlinePillButton label="Remove" onPress={onRemove} />
      </View>
    );
  }

  const empty = input.trim().length === 0;
  return (
    <View>
      <View style={styles.ticket}>
        <TextInput
          value={input}
          onChangeText={onInputChange}
          placeholder="Have an offer code?"
          placeholderTextColor={colors.inkFaint}
          autoCapitalize="characters"
          autoCorrect={false}
          editable={!loading}
          returnKeyType="done"
          onSubmitEditing={onApply}
          style={styles.input}
          accessibilityLabel="Offer code"
        />
        <Pressable onPress={onApply} disabled={loading || empty} accessibilityRole="button" accessibilityLabel="Apply offer code">
          <View style={[styles.apply, (loading || empty) && styles.applyOff]}>
            {loading ? (
              <ActivityIndicator size="small" color={colors.white} />
            ) : (
              <Typography variation="label" style={styles.applyText}>
                Apply
              </Typography>
            )}
          </View>
        </Pressable>
      </View>
      {error ? (
        <Typography variation="caption" style={styles.error}>
          {error}
        </Typography>
      ) : notice ? (
        <Typography variation="caption" style={styles.notice}>
          {notice}
        </Typography>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  ticket: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingLeft: 18,
    paddingRight: 6,
    paddingVertical: 6,
    minHeight: 58,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: colors.lineStrong,
    borderRadius: radius.pill,
    backgroundColor: colors.canvas,
  },
  copy: { flex: 1 },
  code: { fontFamily: fonts.extrabold, color: colors.success, letterSpacing: 0.4 },
  detail: { color: colors.inkSoft },
  input: { flex: 1, fontFamily: fonts.semibold, fontSize: typeScale["body-sm"].fontSize, color: colors.ink, paddingVertical: 10 },
  apply: {
    height: controlHeights.small,
    minWidth: 84,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: colors.ink,
  },
  applyOff: { opacity: 0.35 },
  applyText: { fontFamily: fonts.bold, color: colors.white },
  error: { color: colors.error, marginTop: 6, paddingHorizontal: 18 },
  notice: { color: colors.inkSoft, marginTop: 6, paddingHorizontal: 18 },
});
