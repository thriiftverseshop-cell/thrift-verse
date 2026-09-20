import { Typography } from "@/components/ui/Typography";

import {
  CheckMarkCircleIcon,
  ClockIcon,
  QuestionMarkCircleIcon,
  RefundIcon,
  ShippingBoxIcon,
  XCircleFillIcon,
} from "@/components/icons";
import React from "react";
import { View } from "react-native";
import { alpha, colors } from "@/constants/tokens";

// ─────────────── Types ───────────────

interface OrderStatusCardProps {
  status: string;
  orderCode: string;
  itemsCount: number;
  totalAmount: number;
  paymentMethod: string;
  ncmDeliveryStatus?: string | null;
}

// ─────────────── Icon mapping ───────────────

const ICON_MAP: Record<string, React.ReactNode> = {
  "clock.fill": <ClockIcon width={12} height={12} color={colors.warning} />,
  "shippingbox.fill": (
    <ShippingBoxIcon width={12} height={12} color={colors.info} />
  ),
  "checkmark.circle.fill": (
    <CheckMarkCircleIcon width={12} height={12} color={colors.success} />
  ),
  "xmark.circle.fill": (
    <XCircleFillIcon width={12} height={12} color={colors.error} />
  ),
  "arrow.uturn.left.circle.fill": (
    <RefundIcon width={12} height={12} color={colors.refund} />
  ),
  "questionmark.circle": (
    <QuestionMarkCircleIcon width={12} height={12} color={colors.inkSoft} />
  ),
};

// ─────────────── Status config ───────────────

const STATUS_CONFIG: Record<
  string,
  { bg: string; text: string; label: string; iconKey: string }
> = {
  pending: {
    bg: colors.warningFill,
    text: colors.warning,
    label: "Pending",
    iconKey: "clock.fill",
  },
  processing: {
    bg: colors.infoFill,
    text: colors.info,
    label: "Processing",
    iconKey: "shippingbox.fill",
  },
  completed: {
    bg: colors.successFill,
    text: colors.success,
    label: "Completed",
    iconKey: "checkmark.circle.fill",
  },
  refund_requested: {
    bg: colors.warningFill,
    text: colors.warning,
    label: "Refund Requested",
    iconKey: "arrow.uturn.left.circle.fill",
  },
  cancelled: {
    bg: colors.errorFill,
    text: colors.error,
    label: "Cancelled",
    iconKey: "xmark.circle.fill",
  },
  refunded: {
    bg: colors.refundFill,
    text: colors.refund,
    label: "Refunded",
    iconKey: "arrow.uturn.left.circle.fill",
  },
};

const DEFAULT_STATUS = {
  bg: colors.canvasSunk,
  text: colors.inkSoft,
  label: "Unknown",
  iconKey: "questionmark.circle",
};

// ─────────────── Main component ───────────────

export function OrderStatusCard({
  status,
  orderCode,
  itemsCount,
  totalAmount,
  paymentMethod,
  ncmDeliveryStatus,
}: OrderStatusCardProps) {
  const cfg = STATUS_CONFIG[status] ?? DEFAULT_STATUS;

  // For refund/cancelled states show the order-status label, not the (now
  // stale) NCM delivery status like "Delivered".
  const isRefundOrCancel =
    status === "refund_requested" ||
    status === "refunded" ||
    status === "cancelled";
  const displayLabel =
    !isRefundOrCancel && ncmDeliveryStatus ? ncmDeliveryStatus : cfg.label;

  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: 20,
        overflow: "hidden",
        shadowColor: colors.ink,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 10,
        elevation: 3,
      }}
    >
      {/* ── Top info row ── */}
      <View
        style={{
          padding: 16,
          flexDirection: "row",
          alignItems: "flex-start",
          justifyContent: "space-between",
        }}
      >
        {/* Left: status badge + item count */}
        <View style={{ gap: 6 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 20,
              backgroundColor: cfg.bg,
              alignSelf: "flex-start",
            }}
          >
            {ICON_MAP[cfg.iconKey]}
            <Typography variation="caption"
              style={{
                color: cfg.text,
                fontSize: 12,
                fontWeight: "600",
                marginLeft: 5,
              }}
            >
              {displayLabel}
            </Typography>
          </View>
          <Typography variation="body-sm"
            style={{ color: alpha(colors.ink, 0.55), fontSize: 13 }}
          >
            {itemsCount === 1 ? "1 item" : `${itemsCount} items`}
          </Typography>
        </View>

        {/* Right: amount + payment method */}
        <View style={{ alignItems: "flex-end" }}>
          <Typography variation="h2" style={{ fontSize: 22, color: colors.ink }}>
            Rs. {totalAmount.toLocaleString()}
          </Typography>
          <Typography variation="caption"
            style={{
              color: alpha(colors.ink, 0.4),
              fontSize: 11,
              letterSpacing: 0.5,
              marginTop: 2,
            }}
          >
            PAID VIA {paymentMethod.toUpperCase()}
          </Typography>
        </View>
      </View>
    </View>
  );
}
