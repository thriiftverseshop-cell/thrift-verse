import { LineIcon } from "@/components/_atomic/atoms";
import { CopyChip, TimelineList } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, iconSizes, radius } from "@/constants/tokens";
import { courierLabel } from "@/lib/order-detail-view";
import dayjs from "dayjs";
import React, { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import type { CourierTrackingCardProps } from "./CourierTrackingCard.types";

// Thriftverse's merchant account at NCM — the same on every order.
const NCM_MERCHANT_ID = "37588";

/**
 * NCM delivery tracking. Buyers see the tracking ID and the parcel's journey
 * in plain words. Sellers also get the merchant ID, courier settlement, NCM's
 * charge for the route, and Sync.
 */
export function CourierTrackingCard({ role, ncmOrderId, events, loading, error, onSync, paymentStatus, deliveryCharge }: CourierTrackingCardProps) {
  const [syncing, setSyncing] = useState(false);
  const seller = role === "seller";

  const sync = async () => {
    if (!onSync || syncing) return;
    setSyncing(true);
    await onSync();
    setSyncing(false);
  };

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <LineIcon name="truck" size={iconSizes.md} color={colors.ink} />
        {/* h4 = 16/22 */}
        <Typography variation="h4" style={styles.title}>
          NCM delivery
        </Typography>
        {seller && onSync ? (
          <Pressable onPress={sync} disabled={syncing} hitSlop={8} accessibilityRole="button" accessibilityLabel="Sync with NCM" style={styles.sync}>
            {syncing ? <ActivityIndicator size="small" color={colors.caramel} /> : <LineIcon name="refresh" size={iconSizes.sm} color={colors.caramel} strokeWidth={2} />}
            <Typography variation="label" style={styles.syncText}>
              {syncing ? "Syncing…" : "Sync"}
            </Typography>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.ids}>
        <CopyChip label={seller ? "NCM order" : "Tracking ID"} value={`#${ncmOrderId}`} style={styles.id} />
        {seller ? <CopyChip label="NCM merchant" value={`#${NCM_MERCHANT_ID}`} style={styles.id} /> : null}
      </View>

      {seller ? (
        <Typography variation="caption" style={styles.settlement}>
          Courier payment: {paymentStatus || "Pending"} · NCM charge: {deliveryCharge ? `Rs ${deliveryCharge}` : "—"}
        </Typography>
      ) : null}

      {loading ? (
        <View style={styles.state}>
          <ActivityIndicator color={colors.inkFaint} />
        </View>
      ) : error ? (
        <Typography variation="body-sm" style={styles.stateText}>
          {error}. Pull down to try again.
        </Typography>
      ) : events.length === 0 ? (
        <Typography variation="body-sm" style={styles.stateText}>
          No courier updates yet.
        </Typography>
      ) : (
        <TimelineList
          events={events.map((event, i) => ({
            key: `${event.added_time}-${i}`,
            label: courierLabel(event.status, role),
            time: dayjs(event.added_time).format("MMM D, h:mm A"),
          }))}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.white },
  header: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { flex: 1, fontFamily: fonts.extrabold, color: colors.ink },
  sync: { flexDirection: "row", alignItems: "center", gap: 5 },
  syncText: { fontFamily: fonts.bold, color: colors.caramel },
  ids: { flexDirection: "row", gap: 10 },
  id: { flex: 1 },
  settlement: { color: colors.inkSoft },
  state: { paddingVertical: 12, alignItems: "center" },
  stateText: { color: colors.inkFaint },
});
