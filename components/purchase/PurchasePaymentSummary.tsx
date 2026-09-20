import { Typography } from "@/components/ui/Typography";
import React from "react";
import { View } from "react-native";
import { CashIcon } from "@/components/icons";
import { alpha, colors } from "@/constants/tokens";

/**
 * Buyer-facing payment summary. Deliberately mirrors the seller
 * OrderPaymentSummary layout but OMITS marketplace fee and seller earnings —
 * a buyer must never see the store's financials. It ends on "Total Paid".
 */
interface PurchasePaymentSummaryProps {
  method: string;
  transactionCode: string | null;
  subtotal: number;
  discountedSubtotal: number;
  offerCode: string | null;
  offerDiscountPercent: number | null;
  offerDiscountAmount: number;
  /** What the buyer paid for delivery — 0 when a campaign covered it. */
  shippingFee: number;
  /** What ThriftVerse covered under a free-delivery campaign; 0 when none. */
  deliveryDiscount?: number;
  total: number;
  /** Per-item breakdown for multi-product orders */
  items?: { title: string; quantity: number; price: number }[];
  /** Order was paid in ThriftCoin — show the coin spend instead of cash. */
  paidWithThriftcoin?: boolean;
  thriftcoinSpent?: number;
}

function SummaryRow({
  label,
  value,
  valueColor,
  bold = false,
}: {
  label: string;
  value: string;
  valueColor?: string;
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
        borderBottomWidth: 1,
        borderBottomColor: alpha(colors.ink, 0.06),
      }}
    >
      <Typography
        variation="body-sm"
        style={{ fontSize: 13, color: alpha(colors.ink, 0.55) }}
      >
        {label}
      </Typography>
      <Typography
        variation={bold ? "label" : "body-sm"}
        style={{ fontSize: 14, color: valueColor ?? colors.ink }}
      >
        {value}
      </Typography>
    </View>
  );
}

export function PurchasePaymentSummary({
  method,
  transactionCode,
  subtotal,
  discountedSubtotal,
  offerCode,
  offerDiscountPercent,
  offerDiscountAmount,
  shippingFee,
  deliveryDiscount = 0,
  total,
  items,
  paidWithThriftcoin = false,
  thriftcoinSpent = 0,
}: PurchasePaymentSummaryProps) {
  const hasOffer = !!(
    offerCode ||
    offerDiscountPercent ||
    offerDiscountAmount > 0
  );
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
      <View
        style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4 }}
      >
        <Typography
          variation="caption"
          style={{
            fontSize: 11,
            color: alpha(colors.ink, 0.4),
            letterSpacing: 0.8,
            fontWeight: "700",
          }}
        >
          PAYMENT SUMMARY
        </Typography>
      </View>

      <SummaryRow label="Payment Method" value={method} bold />
      {transactionCode && (
        <SummaryRow label="Transaction ID" value={transactionCode} />
      )}

      <View
        style={{
          height: 1,
          backgroundColor: alpha(colors.ink, 0.06),
          marginHorizontal: 16,
        }}
      />

      {hasItemBreakdown &&
        items!.map((item, idx) => (
          <SummaryRow
            key={idx}
            label={`${item.title} ×${item.quantity}`}
            value={`Rs. ${item.price.toLocaleString()}`}
          />
        ))}

      <SummaryRow
        label={hasItemBreakdown ? "Items Total" : "Subtotal"}
        value={`Rs. ${subtotal.toLocaleString()}`}
        bold
      />

      {hasOffer && (
        <>
          <SummaryRow
            label="Offer Code"
            value={
              offerCode && offerDiscountPercent
                ? `${offerCode} (${offerDiscountPercent}% OFF)`
                : offerCode ||
                  (offerDiscountPercent
                    ? `${offerDiscountPercent}% OFF`
                    : "Applied")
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

      {/* A covered delivery still gets a row. Dropping the line entirely would
          read as "there was no delivery charge" rather than "ThriftVerse paid
          it", and the buyer would never learn what the campaign saved them. */}
      {deliveryDiscount > 0 ? (
        <SummaryRow
          label="Shipping Fee"
          value={`FREE · saved Rs. ${deliveryDiscount.toLocaleString()}`}
          valueColor={colors.success}
        />
      ) : (
        shippingFee > 0 && (
          <SummaryRow
            label="Shipping Fee"
            value={`Rs. ${shippingFee.toLocaleString()}`}
          />
        )
      )}

      {/* Total paid — highlighted row (no marketplace fee / earnings here) */}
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
          backgroundColor: colors.white,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <CashIcon width={16} height={16} color={colors.amber} />
          <Typography
            variation="label"
            style={{ fontSize: 14, color: colors.ink }}
          >
            {paidWithThriftcoin ? "Paid with Thrift Coin" : "Total Paid"}
          </Typography>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          {paidWithThriftcoin ? (
            <>
              <Typography
                variation="h2"
                style={{ fontSize: 20, color: colors.amber }}
              >
                {thriftcoinSpent.toLocaleString()} coins
              </Typography>
              <Typography
                variation="caption"
                style={{ fontSize: 12, color: alpha(colors.ink, 0.5) }}
              >
                worth Rs. {Math.round(total).toLocaleString()}
              </Typography>
            </>
          ) : (
            <Typography
              variation="h2"
              style={{ fontSize: 20, color: colors.amber }}
            >
              Rs. {Math.round(total).toLocaleString()}
            </Typography>
          )}
        </View>
      </View>
    </View>
  );
}
