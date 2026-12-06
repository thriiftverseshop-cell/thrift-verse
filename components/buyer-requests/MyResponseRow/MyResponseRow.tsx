import { StatusBadge, ThumbStack } from "@/components/_atomic/atoms";
import { OutlinePillButton } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius } from "@/constants/tokens";
import { canWithdraw, RESPONSE_STATUS } from "@/lib/buyer-requests";
import { formatRupees } from "@/lib/format-currency";
import { daysAgoLabel } from "@/lib/relative-time";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { MyResponseRowProps } from "./MyResponseRow.types";

/**
 * One of the seller's responses: the listings they offered, the request they
 * answered, where it stands, and (until the buyer has been told) a way to take
 * it back. Styling lives on the inner View: NativeWind drops a Pressable style
 * function.
 */
export function MyResponseRow({ response, onPress, onWithdraw, withdrawing = false }: MyResponseRowProps) {
  const status = RESPONSE_STATUS[response.status];
  const photos = response.products.map((product) => product.cover_image).filter((uri): uri is string => Boolean(uri));
  const note = response.status === "rejected" && response.rejected_reason ? response.rejected_reason : status.note;
  const offered = response.offered_price ? ` · offered ${formatRupees(response.offered_price)}` : "";

  return (
    <View style={styles.card}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${response.request_title}, ${status.label}`}
      >
        {({ pressed }) => (
          <View style={[styles.main, pressed && styles.pressed]}>
            <ThumbStack uris={photos} size={48} />
            <View style={styles.copy}>
              {/* h5 = 15/21 · caption = 12/16 */}
              <Typography variation="h5" style={styles.title} numberOfLines={1}>
                {response.request_title}
              </Typography>
              <Typography variation="caption" style={styles.meta} numberOfLines={1}>
                {`${response.products.length} ${response.products.length === 1 ? "listing" : "listings"}${offered} · ${daysAgoLabel(response.created_at)}`}
              </Typography>
            </View>
            <StatusBadge label={status.label} tone={status.tone} />
          </View>
        )}
      </Pressable>

      <Typography variation="caption" style={styles.note}>
        {note}
      </Typography>

      {canWithdraw(response.status) ? (
        <OutlinePillButton
          label={withdrawing ? "Withdrawing…" : "Withdraw"}
          onPress={withdrawing ? () => {} : onWithdraw}
          style={styles.withdraw}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 8,
    padding: 14,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  main: { flexDirection: "row", alignItems: "center", gap: 12 },
  pressed: { opacity: 0.7 },
  copy: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.bold, color: colors.ink },
  meta: { color: colors.inkFaint },
  note: { color: colors.inkSoft },
  withdraw: { alignSelf: "flex-start" },
});
