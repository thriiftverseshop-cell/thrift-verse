import { Typography } from "@/components/ui/Typography";

import React from "react";
import { Linking, TouchableOpacity, View } from "react-native";
import { ArrowUpRightIcon, CashIcon } from "@/components/icons";
import { alpha, colors } from "@/constants/tokens";

interface OrderPaymentSummaryProps {
  method: string;
  transactionCode: string | null;
  subtotal: number;
  discountedSubtotal: number;
  offerCode: string | null;
  offerDiscountPercent: number | null;
  offerDiscountAmount: number;
  shippingFee: number;
  sellersEarning: number;
  /** Per-item breakdown for multi-product orders */
  items?: { title: string; quantity: number; price: number }[];
}

function SummaryRow({
  label,
  value,
  valueColor,
  isLast = false,
  bold = false,
}: {
  label: string;
  value: string;
  valueColor?: string;
  isLast?: boolean;
  bold?: boolean;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 16,
        paddingVertical: 11,
        borderBottomWidth: isLast ? 0 : 1,
        borderBottomColor: alpha(colors.ink, 0.06),
      }}
    >
      <Typography variation="body-sm" style={{ fontSize: 13, color: alpha(colors.ink, 0.55) }}>
        {label}
      </Typography>
      {bold ? (
        <Typography variation="label" style={{ fontSize: 14, color: valueColor ?? colors.ink }}>
          {value}
        </Typography>
      ) : (
        <Typography variation="body-sm" style={{ fontSize: 14, color: valueColor ?? colors.ink }}>
          {value}
        </Typography>
      )}
    </View>
  );
}

export function OrderPaymentSummary({
  method,
  transactionCode,
  subtotal,
  discountedSubtotal,
  offerCode,
  offerDiscountPercent,
  offerDiscountAmount,
  shippingFee,
  sellersEarning,
  items,
}: OrderPaymentSummaryProps) {
  // What came off the seller's items, from the order's saved earnings — the
  // fee rate depends on the seller and can change (085), so never re-derive it.
  const marketplaceFee = Math.max(0, Math.round(discountedSubtotal - sellersEarning));
  const hasOffer = !!(offerCode || offerDiscountPercent || offerDiscountAmount > 0);
  const hasItemBreakdown = items && items.length > 1;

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
      {/* Section label */}
      <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4 }}>
        <Typography variation="caption"
          style={{ fontSize: 11, color: alpha(colors.ink, 0.4), letterSpacing: 0.8, fontWeight: "700" }}
        >
          PAYMENT SUMMARY
        </Typography>
      </View>

      {/* Method + transaction */}
      <SummaryRow label="Payment Method" value={method} bold />
      {transactionCode && <SummaryRow label="Transaction ID" value={transactionCode} />}

      {/* Divider before amounts */}
      <View style={{ height: 1, backgroundColor: alpha(colors.ink, 0.06), marginHorizontal: 16 }} />

      {/* Per-item breakdown (multi-product) */}
      {hasItemBreakdown &&
        items!.map((item, idx) => (
          <SummaryRow
            key={idx}
            label={`${item.title} ×${item.quantity}`}
            value={`Rs. ${item.price.toLocaleString()}`}
          />
        ))}

      {/* Subtotal */}
      <SummaryRow
        label={hasItemBreakdown ? "Items Total" : "Subtotal"}
        value={`Rs. ${subtotal.toLocaleString()}`}
        bold
      />

      {/* Offer code */}
      {hasOffer && (
        <>
          <SummaryRow
            label="Offer Code"
            value={
              offerCode && offerDiscountPercent
                ? `${offerCode} (${offerDiscountPercent}% OFF)`
                : offerCode ||
                  (offerDiscountPercent ? `${offerDiscountPercent}% OFF` : "Applied")
            }
            valueColor={colors.success}
          />
          {offerDiscountAmount > 0 && (
            <SummaryRow
              label="Discount"
              value={`- Rs. ${offerDiscountAmount.toLocaleString()}`}
              valueColor={colors.success}
            />
          )}
          {discountedSubtotal < subtotal && (
            <SummaryRow
              label="Discounted Total"
              value={`Rs. ${discountedSubtotal.toLocaleString()}`}
              bold
            />
          )}
        </>
      )}

      {/* Shipping fee */}
      {shippingFee > 0 && (
        <SummaryRow
          label="Shipping Fee"
          value={`Rs. ${shippingFee.toLocaleString()}`}
        />
      )}

      {/* Marketplace fee */}
      <SummaryRow
        label="Marketplace Fee"
        value={`- Rs. ${marketplaceFee.toLocaleString()}`}
        valueColor={colors.error}
      />

      {/* Total earnings — highlighted row */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 16,
          paddingVertical: 18,
          borderTopWidth: 1,
          borderTopColor: alpha(colors.ink, 0.08),
          borderStyle: "dashed",
          backgroundColor: colors.canvas,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <CashIcon width={16} height={16} color={colors.amber} />
          <Typography variation="label" style={{ fontSize: 14, color: colors.ink }}>
            Total Earnings
          </Typography>
        </View>
        <Typography variation="h2" style={{ fontSize: 20, color: colors.amber }}>
          Rs. {Math.round(sellersEarning).toLocaleString()}
        </Typography>
      </View>

      {/* Pricing info link */}
      <TouchableOpacity
        onPress={() =>
          Linking.openURL("https://www.thriftverse.shop/blogs/payment-and-pricing")
        }
        activeOpacity={0.7}
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          paddingVertical: 16,
          gap: 4,
          borderTopWidth: 1,
          borderTopColor: alpha(colors.ink, 0.05),
        }}
      >
        <Typography variation="body-sm" style={{ fontSize: 12, color: alpha(colors.ink, 0.4) }}>
          How does pricing work?
        </Typography>
        <ArrowUpRightIcon width={11} height={11} color={alpha(colors.ink, 0.35)} />
      </TouchableOpacity>
    </View>
  );
}
