import { RefundIcon } from "@/components/icons";
import { Typography } from "@/components/ui/Typography";
import { OrderDetail } from "@/lib/types/order";
import React from "react";
import { Image, View } from "react-native";
import { alpha, colors } from "@/constants/tokens";

interface RefundStatusCardProps {
  refund: NonNullable<OrderDetail["refund"]>;
}

const STATUS_CONFIG: Record<
  string,
  { bg: string; text: string; label: string; note: string }
> = {
  pending: {
    bg: colors.warningFill,
    text: colors.warning,
    label: "Refund Requested",
    note: "Our team is reviewing your request.",
  },
  approved: {
    bg: colors.refundFill,
    text: colors.refund,
    label: "Refund Approved",
    note: "Your refund has been approved and is being processed.",
  },
  rejected: {
    bg: colors.errorFill,
    text: colors.error,
    label: "Refund Rejected",
    note: "This refund request was not approved.",
  },
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/**
 * Read-only refund case card (migration 032). Shown on both the buyer and
 * seller order-detail screens whenever a refund request exists.
 */
export function RefundStatusCard({ refund }: RefundStatusCardProps) {
  const cfg = STATUS_CONFIG[refund.status] ?? STATUS_CONFIG.pending;

  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: 16,
        padding: 16,
        gap: 10,
        shadowColor: colors.ink,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 10,
        elevation: 3,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <RefundIcon width={18} height={18} color={cfg.text} />
          <Typography variation="label" style={{ fontSize: 14, color: colors.ink }}>
            Refund
          </Typography>
        </View>
        <View
          style={{
            backgroundColor: cfg.bg,
            paddingHorizontal: 10,
            paddingVertical: 4,
            borderRadius: 999,
          }}
        >
          <Typography variation="caption" style={{ fontSize: 12, color: cfg.text }}>
            {cfg.label}
          </Typography>
        </View>
      </View>

      <Typography
        variation="caption"
        style={{ fontSize: 12, color: alpha(colors.ink, 0.5) }}
      >
        Requested on {formatDate(refund.createdAt)}
      </Typography>

      <Typography variation="body-sm" style={{ color: colors.ink }}>
        {cfg.note}
      </Typography>

      {refund.reason ? (
        <Typography variation="body-sm" style={{ color: colors.ink }}>
          Reason: {refund.reason}
        </Typography>
      ) : null}

      {refund.photos.length > 0 ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 2 }}>
          {refund.photos.map((uri) => (
            <Image
              key={uri}
              source={{ uri }}
              style={{
                width: 64,
                height: 64,
                borderRadius: 10,
                backgroundColor: alpha(colors.ink, 0.06),
              }}
            />
          ))}
        </View>
      ) : null}

      {refund.adminNote ? (
        <View
          style={{
            backgroundColor: alpha(colors.ink, 0.04),
            borderRadius: 12,
            padding: 12,
            marginTop: 2,
          }}
        >
          <Typography
            variation="caption"
            style={{ fontSize: 11, color: alpha(colors.ink, 0.45) }}
          >
            Note from our team
          </Typography>
          <Typography variation="body-sm" style={{ color: colors.ink, marginTop: 2 }}>
            {refund.adminNote}
          </Typography>
        </View>
      ) : null}
    </View>
  );
}
