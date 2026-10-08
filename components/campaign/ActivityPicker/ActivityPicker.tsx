import { LineIcon } from "@/components/_atomic/atoms";
import { RadioCard } from "@/components/_atomic/molecules";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { colors, radius, spacing } from "@/constants/tokens";
import { formatCampaignDate, formatNpr } from "@/lib/campaigns";
import React from "react";
import { StyleSheet, View } from "react-native";
import type { ActivityPickerProps } from "./ActivityPicker.types";

/**
 * Pick one activity. The ThriftCoin card never asks for a code: the server
 * finds the entrant's own top-up, so the card just shows whether there is one
 * and offers to load coins when there isn't. Only a paid top-up counts: an
 * attempt left unfinished in eSewa reads "Payment not complete", never "processing",
 * and the Load button stays so nobody is stuck waiting.
 */
export function ActivityPicker({
  activities,
  selected,
  onSelect,
  topup,
  topupKept = false,
  topupUnpaid,
  onLoadCoins,
  onCheckPayment,
  reelField,
  error,
}: ActivityPickerProps) {
  return (
    <View style={styles.list}>
      {activities.includes("thriftcoins") ? (
        <RadioCard
          title="Load ThriftCoin"
          subtitle="Top up any amount from Rs 50 with eSewa. Spending it is up to you."
          selected={selected === "thriftcoins"}
          onPress={() => onSelect("thriftcoins")}
        >
          {selected === "thriftcoins" ? (
            <View style={styles.detail}>
              {topup ? (
                <View style={[styles.status, styles.statusDone]}>
                  <LineIcon name="check" size={16} color={colors.successText} strokeWidth={2.2} />
                  {/* label = 13/18 */}
                  <Typography variation="label" style={styles.doneText}>
                    {topupKept
                      ? `Already paid — your ${formatNpr(topup.amountNpr)} top-up from ${formatCampaignDate(topup.createdAt)} still counts`
                      : `${formatNpr(topup.amountNpr)} loaded · ${formatCampaignDate(topup.createdAt)}`}
                  </Typography>
                </View>
              ) : (
                <>
                  {/* Started but never paid — eSewa cancelled, closed or
                      abandoned. Only a paid top-up counts, so say so plainly
                      and let them load again. */}
                  {topupUnpaid ? (
                    <View style={[styles.status, styles.statusUnpaid]} accessibilityRole="alert">
                      <LineIcon name="close" size={16} color={colors.errorText} strokeWidth={2.2} />
                      <View style={styles.unpaidCopy}>
                        <Typography variation="label" style={styles.unpaidTitle}>
                          {"Payment not complete"}
                        </Typography>
                        {/* caption = 12/16 */}
                        <Typography variation="caption" style={styles.unpaidText}>
                          {"Your eSewa payment didn't go through, so it doesn't count yet."}
                        </Typography>
                      </View>
                    </View>
                  ) : null}
                  <Button
                    label={topupUnpaid ? "Load ThriftCoin again" : "Load ThriftCoin"}
                    size="compact"
                    variant="primary"
                    onPress={onLoadCoins}
                    fullWidth
                  />
                  {onCheckPayment ? (
                    <Button
                      label="I've paid — check again"
                      size="compact"
                      variant="secondary"
                      onPress={onCheckPayment}
                      fullWidth
                    />
                  ) : null}
                </>
              )}
              {/* caption = 12/16 */}
              <Typography variation="caption" style={styles.note}>
                {"ThriftCoin can't be withdrawn back to eSewa."}
              </Typography>
            </View>
          ) : null}
        </RadioCard>
      ) : null}

      {activities.includes("reel") ? (
        <RadioCard
          title="Make a reel"
          subtitle="Post a public video about Thriftverse and tag us."
          selected={selected === "reel"}
          onPress={() => onSelect("reel")}
        >
          {selected === "reel" ? <View style={styles.detail}>{reelField}</View> : null}
        </RadioCard>
      ) : null}

      {error ? (
        <Typography variation="caption" style={styles.error} accessibilityRole="alert">
          {error}
        </Typography>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  detail: { marginTop: 12, gap: spacing.sm },
  status: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.img,
    borderWidth: 1,
  },
  statusDone: { backgroundColor: colors.successSurface, borderColor: colors.successBorder },
  statusUnpaid: { alignItems: "flex-start", backgroundColor: colors.errorSurface, borderColor: colors.errorBorder },
  doneText: { flexShrink: 1, color: colors.successText },
  unpaidCopy: { flex: 1, gap: 2 },
  unpaidTitle: { color: colors.errorText },
  unpaidText: { color: colors.errorText },
  note: { color: colors.inkFaint },
  error: { color: colors.error },
});
