import { RefundIcon } from "@/components/icons";
import { Typography } from "@/components/ui/Typography";
import { OrderDetail } from "@/lib/types/order";
import React from "react";
import { Image, View } from "react-native";

interface RefundStatusCardProps {
  refund: NonNullable<OrderDetail["refund"]>;
}

const STATUS_CONFIG: Record<
  string,
  { bg: string; text: string; label: string; note: string }
> = {
  pending: {
    bg: "#FEF3C7",
    text: "#D97706",
    label: "Refund Requested",
    note: "Our team is reviewing your request.",
  },
  approved: {
    bg: "#E9D5FF",
    text: "#7C3AED",
    label: "Refund Approved",
    note: "Your refund has been approved and is being processed.",
  },
  rejected: {
    bg: "#FEE2E2",
    text: "#DC2626",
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
        backgroundColor: "#FFFFFF",
        borderRadius: 16,
        padding: 16,
        gap: 10,
        shadowColor: "#000",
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
          <Typography variation="label" style={{ fontSize: 14, color: "#3B2F2F" }}>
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
        style={{ fontSize: 12, color: "rgba(59,48,48,0.5)" }}
      >
        Requested on {formatDate(refund.createdAt)}
      </Typography>

      <Typography variation="body-sm" style={{ color: "#3B2F2F" }}>
        {cfg.note}
      </Typography>

      {refund.reason ? (
        <Typography variation="body-sm" style={{ color: "#3B2F2F" }}>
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
                backgroundColor: "rgba(59,48,48,0.06)",
              }}
            />
          ))}
        </View>
      ) : null}

      {refund.adminNote ? (
        <View
          style={{
            backgroundColor: "rgba(59,48,48,0.04)",
            borderRadius: 12,
            padding: 12,
            marginTop: 2,
          }}
        >
          <Typography
            variation="caption"
            style={{ fontSize: 11, color: "rgba(59,48,48,0.45)" }}
          >
            Note from our team
          </Typography>
          <Typography variation="body-sm" style={{ color: "#3B2F2F", marginTop: 2 }}>
            {refund.adminNote}
          </Typography>
        </View>
      ) : null}
    </View>
  );
}
