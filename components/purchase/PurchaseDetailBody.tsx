import { NCMTrackingSection } from "@/components/order";
import { OrderItemsList } from "@/components/order-detail/OrderItemsList";
import { OrderShippingSection } from "@/components/order-detail/OrderShippingSection";
import { OrderStatusCard } from "@/components/order-detail/OrderStatusCard";
import { RefundStatusCard } from "@/components/order-detail/RefundStatusCard";
import Typography from "@/components/ui/Typography";
import { StoreIcon, XCircleFillIcon } from "@/components/icons";
import { OrderDetail } from "@/lib/types/order";
import React from "react";
import { RefreshControl, ScrollView, TouchableOpacity, View } from "react-native";
import { PurchasePaymentSummary } from "./PurchasePaymentSummary";
import { alpha, colors } from "@/constants/tokens";

interface PurchaseDetailBodyProps {
  order: OrderDetail;
  refreshing: boolean;
  refreshTrigger: number;
  onRefresh: () => void;
  /**
   * Show the low-emphasis "Report an issue" refund link beneath the payment
   * summary (completed NCM order within the refund window, owned by the buyer).
   */
  canRequestRefund?: boolean;
  onRequestRefund?: () => void;
}

/**
 * Read-only purchase view for buyers. Shows status, who it was bought from,
 * delivery tracking, items, delivery address and a buyer payment summary.
 * No edit / NCM-send / contact-as-seller actions, and never the seller's
 * earnings or marketplace fee.
 */
export function PurchaseDetailBody({
  order,
  refreshing,
  refreshTrigger,
  onRefresh,
  canRequestRefund,
  onRequestRefund,
}: PurchaseDetailBodyProps) {
  const itemsCount =
    order.items.length > 1 ? order.items.length : order.quantity;
  const storeName =
    order.seller?.name || order.seller?.storeUsername || "Store";

  return (
    <ScrollView
      style={{ flex: 1 }}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: 110 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.ink}
          colors={[colors.ink]}
        />
      }
    >
      <OrderStatusCard
        status={order.status}
        orderCode={order.orderCode}
        itemsCount={itemsCount}
        totalAmount={order.payment.total}
        paymentMethod={
          order.paidWithThriftcoin ? "Thrift Coin" : order.payment.method
        }
        ncmDeliveryStatus={order.ncm?.deliveryStatus}
      />

      {/* Refund case (032) */}
      {order.refund ? <RefundStatusCard refund={order.refund} /> : null}

      {/* Cancellation details */}
      {order.status === "cancelled" && order.cancellation ? (
        <View
          style={{
            backgroundColor: colors.white,
            borderRadius: 16,
            padding: 16,
            gap: 6,
            shadowColor: colors.ink,
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.06,
            shadowRadius: 10,
            elevation: 3,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <XCircleFillIcon width={18} height={18} color={colors.error} />
            <Typography variation="label" style={{ fontSize: 14, color: colors.error }}>
              Order cancelled
            </Typography>
          </View>
          <Typography
            variation="caption"
            style={{ fontSize: 12, color: alpha(colors.ink, 0.5) }}
          >
            {new Date(order.cancellation.cancelledAt).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </Typography>
          {order.cancellation.reason ? (
            <Typography variation="body-sm" style={{ color: colors.ink }}>
              Reason: {order.cancellation.reason}
            </Typography>
          ) : null}
          {order.cancellation.refundDue ? (
            <Typography variation="body-sm" style={{ color: colors.warningDeep }}>
              Refund pending — our team will process it manually.
            </Typography>
          ) : null}
        </View>
      ) : null}

      {/* Sold by */}
      {order.seller && (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            backgroundColor: colors.white,
            borderRadius: 16,
            padding: 16,
            shadowColor: colors.ink,
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.06,
            shadowRadius: 10,
            elevation: 3,
          }}
        >
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              backgroundColor: alpha(colors.ink, 0.06),
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <StoreIcon width={20} height={20} color={colors.ink} />
          </View>
          <View style={{ flex: 1 }}>
            <Typography
              variation="caption"
              style={{ fontSize: 11, color: alpha(colors.ink, 0.45) }}
            >
              Sold by
            </Typography>
            <Typography
              variation="label"
              style={{ fontSize: 14, color: colors.ink }}
              numberOfLines={1}
            >
              {storeName}
            </Typography>
            {order.seller.storeUsername ? (
              <Typography
                variation="caption"
                style={{ fontSize: 12, color: alpha(colors.ink, 0.5) }}
              >
                @{order.seller.storeUsername}
              </Typography>
            ) : null}
          </View>
        </View>
      )}

      {/* Delivery tracking (read-only).
          variant="buyer" so this shows only the parcel's journey. We also
          deliberately do NOT pass paymentStatus / deliveryCharge: those are
          Thriftverse↔NCM settlement figures, and deliveryCharge in particular
          is NCM's real cost for the route, which differs from the flat
          SHIPPING_FEES rate on the buyer's receipt below. Showing it made
          buyers think they had been charged the wrong shipping.
          NCMCommentsSection is omitted too — it posts to the courier's order
          record, which is the seller's channel, not the buyer's. */}
      {order.ncm?.orderId ? (
        <View>
          <Typography variation="label" className="text-brand-espresso">
            Delivery Tracking
          </Typography>
          <NCMTrackingSection
            variant="buyer"
            ncmOrderId={order.ncm.orderId}
            deliveryStatus={order.ncm.deliveryStatus}
            lastSyncedAt={order.ncm.lastSyncedAt}
            refreshTrigger={refreshTrigger}
          />
        </View>
      ) : null}

      <Typography variation="label" className="text-brand-espresso">
        {order.items.length > 1
          ? `Items in Order (${order.items.length})`
          : "Item in Order"}
      </Typography>
      <OrderItemsList
        items={order.items}
        product={order.product}
        quantity={order.quantity}
      />

      <Typography variation="label" className="text-brand-espresso">
        Delivery Details
      </Typography>
      <OrderShippingSection
        method={order.shipping.method}
        fee={order.shipping.fee}
        address={order.shipping.address}
      />

      <Typography variation="label" className="text-brand-espresso">
        Payment Summary
      </Typography>
      <PurchasePaymentSummary
        method={order.paidWithThriftcoin ? "Thrift Coin" : order.payment.method}
        paidWithThriftcoin={order.paidWithThriftcoin}
        thriftcoinSpent={order.thriftcoinSpent}
        transactionCode={order.payment.transactionCode}
        subtotal={order.payment.subtotal}
        discountedSubtotal={order.payment.discountedSubtotal}
        offerCode={order.payment.offerCode}
        offerDiscountPercent={order.payment.offerDiscountPercent}
        offerDiscountAmount={order.payment.offerDiscountAmount}
        shippingFee={order.shipping.fee}
        deliveryDiscount={order.shipping.deliveryDiscount}
        total={order.payment.total}
        items={
          order.items.length > 1
            ? order.items.map((i) => ({
                title: i.title,
                quantity: i.quantity,
                price: i.price,
              }))
            : undefined
        }
      />

      {/*
        Refund entry point — intentionally low-emphasis and framed around the
        problem, not the remedy (Vinted's "I have an issue" / Depop's "Need
        Help?" pattern). It sits quietly below the payment summary and links to
        the dedicated /refund flow, using the brand espresso rather than a loud
        CTA colour so a happy buyer never reads it as a prompt to refund.
      */}
      {canRequestRefund && onRequestRefund ? (
        <View style={{ alignItems: "center", paddingTop: 2, paddingBottom: 4 }}>
          <Typography
            variation="body"
            style={{ fontSize: 14, color: colors.ink }}
          >
            Something wrong with this order?
          </Typography>
          <TouchableOpacity
            onPress={onRequestRefund}
            activeOpacity={0.7}
            hitSlop={{ top: 10, bottom: 10, left: 12, right: 12 }}
            style={{ paddingVertical: 6 }}
          >
            <Typography
              variation="label"
              style={{
                fontSize: 15,
                color: colors.ink,
                textDecorationLine: "underline",
              }}
            >
              Report an issue
            </Typography>
          </TouchableOpacity>
        </View>
      ) : null}
    </ScrollView>
  );
}
