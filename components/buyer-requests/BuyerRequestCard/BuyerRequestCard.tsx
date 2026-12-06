import { LineIcon, StatusBadge } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, radius } from "@/constants/tokens";
import { attributeChips, budgetLabel, RESPONSE_STATUS, timeLeftLabel, URGENCY_LABEL } from "@/lib/buyer-requests";
import { daysAgoLabel } from "@/lib/relative-time";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { BuyerRequestCardProps } from "./BuyerRequestCard.types";

/**
 * One request on the board: what the buyer wants, their budget, how soon, and
 * how long it stays open. A seller who already answered sees their response
 * status instead of the urgency badge. Styling lives on the inner View:
 * NativeWind drops a Pressable style function.
 */
export function BuyerRequestCard({ request, onPress }: BuyerRequestCardProps) {
  const timeLeft = timeLeftLabel(request.expires_at);
  const chips = attributeChips(request.attributes);
  const answered = request.my_response_status ? RESPONSE_STATUS[request.my_response_status] : null;
  const where = [request.category, request.city].filter(Boolean).join(" · ");

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${request.title}, ${budgetLabel(request)}, ${URGENCY_LABEL[request.urgency]}`}
    >
      {({ pressed }) => (
        <View style={[styles.card, pressed && styles.pressed]}>
          <View style={styles.top}>
            {answered ? (
              <StatusBadge label={answered.label} tone={answered.tone} />
            ) : (
              <StatusBadge label={URGENCY_LABEL[request.urgency]} tone={request.urgency === "asap" ? "deal" : "neutral"} />
            )}
            {timeLeft ? (
              // caption = 12/16
              <Typography variation="caption" style={styles.time}>
                {timeLeft}
              </Typography>
            ) : null}
          </View>

          {/* h4 = 16/22 */}
          <Typography variation="h4" style={styles.title} numberOfLines={2}>
            {request.title}
          </Typography>

          {/* body-sm = 15/21 */}
          <Typography variation="body-sm" style={styles.budget}>
            {budgetLabel(request)}
          </Typography>

          {chips.length > 0 ? (
            <Typography variation="caption" style={styles.meta} numberOfLines={1}>
              {chips.join(" · ")}
            </Typography>
          ) : null}

          <View style={styles.footer}>
            <Typography variation="caption" style={styles.meta} numberOfLines={1}>
              {`${where} · posted ${daysAgoLabel(request.created_at)}`}
            </Typography>
            <LineIcon name="chevron-right" size={16} color={colors.inkFaint} />
          </View>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 6,
    padding: 16,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  pressed: { backgroundColor: colors.canvas },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  time: { color: colors.inkFaint },
  title: { fontFamily: fonts.bold, color: colors.ink },
  budget: { fontFamily: fonts.bold, color: colors.caramel },
  meta: { color: colors.inkFaint, flexShrink: 1 },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 2 },
});
