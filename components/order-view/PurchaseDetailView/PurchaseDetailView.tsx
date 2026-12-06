import { BackTopBar, InfoCard, NoticeCard, SellerSummaryCard, TotalsCard } from "@/components/_atomic/molecules";
import { CancelOrderModal } from "@/components/modals/CancelOrderModal";
import { SellerReviewModal } from "@/components/modals/SellerReviewModal";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import { useCourierTimeline } from "@/hooks/useCourierTimeline";
import { usePurchaseActions } from "@/hooks/usePurchaseActions";
import { Events, track } from "@/lib/analytics/events";
import { shortDate } from "@/lib/my-orders";
import {
  addressLine,
  deliveryMethodLabel,
  displayOrderCode,
  orderHeadline,
  orderMoney,
  paymentLabel,
  transactionLine,
} from "@/lib/order-detail-view";
import { BUYING_STEPS } from "@/lib/order-progress";
import { useRouter } from "expo-router";
import React, { useEffect, useRef } from "react";
import { RefreshControl, ScrollView, StatusBar, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CourierTrackingCard } from "../CourierTrackingCard";
import { OrderDetailStates } from "../OrderDetailStates";
import { OrderItemsCard } from "../OrderItemsCard";
import { OrderStatusHero } from "../OrderStatusHero";
import { PurchaseDock } from "../PurchaseDock";
import { RefundCaseCard } from "../RefundCaseCard";
import type { PurchaseDetailViewProps } from "./PurchaseDetailView.types";

/**
 * A buyer's order: where it is, courier tracking in plain words, what was
 * bought and from whom, delivery and payment, then the receipt and — while
 * allowed — cancel. Never shows the seller's earnings or NCM's costs.
 */
export function PurchaseDetailView({ detail }: PurchaseDetailViewProps) {
  const router = useRouter();
  const { order } = detail;
  const actions = usePurchaseActions(order, detail.loadOrder);
  const tracking = useCourierTimeline(order?.ncm?.orderId, detail.refreshTrigger);

  // Once per order per visit; the order reloads on focus and pull-to-refresh.
  const viewedId = useRef<string | null>(null);
  const orderId = order?.id;
  useEffect(() => {
    if (!orderId || viewedId.current === orderId) return;
    viewedId.current = orderId;
    track(Events.ORDER_VIEWED);
  }, [orderId]);

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <BackTopBar title="Order details" onBack={() => router.back()} />

      {detail.loading || !order ? (
        <OrderDetailStates loading={detail.loading} onBack={() => router.back()} />
      ) : (
        <>
          <ScrollView
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={detail.refreshing} onRefresh={detail.onRefresh} tintColor={colors.ink} />}
          >
            <OrderStatusHero
              headline={orderHeadline(order, "buyer")}
              code={displayOrderCode(order.orderCode)}
              placedOn={shortDate(order.createdAt)}
              steps={BUYING_STEPS}
            />
            {order.refund ? <RefundCaseCard refund={order.refund} role="buyer" /> : null}
            {order.status === "cancelled" && (order.cancellation?.reason || order.cancellation?.refundDue) ? (
              <NoticeCard
                tone="error"
                title="About the cancellation"
                lines={[
                  order.cancellation.reason ? `Reason: ${order.cancellation.reason}` : "",
                  order.cancellation.refundDue ? "Refund pending — our team will send it to you." : "",
                ]}
              />
            ) : null}
            {order.ncm?.orderId ? (
              <CourierTrackingCard role="buyer" ncmOrderId={order.ncm.orderId} {...tracking} />
            ) : null}

            <OrderItemsCard order={order} />
            {order.seller ? (
              <SellerSummaryCard
                name={order.seller.name || order.seller.storeUsername || "Seller"}
                verified={false}
                meta={order.seller.storeUsername ? `Sold by @${order.seller.storeUsername}` : "Seller"}
                onViewStore={() => router.push(`/store/${order.sellerId}` as never)}
              />
            ) : null}
            <InfoCard
              label="Delivery to"
              title={[order.buyer.name, order.buyer.phone].filter(Boolean).join(" · ")}
              lines={[addressLine(order.shipping.address), deliveryMethodLabel(order.shipping.method)]}
            />
            <InfoCard label="Payment" title={paymentLabel(order)} lines={[transactionLine(order.payment.transactionCode)]} />
            <TotalsCard {...orderMoney(order, "buyer")} />

            {actions.canRequestRefund ? (
              // body-sm = 15/21
              <Typography variation="body-sm" style={styles.issue}>
                Something wrong with this order?{" "}
                <Typography variation="body-sm" style={styles.issueLink} onPress={() => router.push(`/refund/${order.id}` as never)} accessibilityRole="link">
                  Report an issue
                </Typography>
              </Typography>
            ) : null}
          </ScrollView>

          <PurchaseDock order={order} canCancel={actions.canCancel} onCancel={actions.openCancel} />

          <CancelOrderModal
            visible={actions.cancelOpen}
            submitting={actions.cancelling}
            prepaid={actions.isPrepaid}
            onConfirm={actions.confirmCancel}
            onClose={actions.closeCancel}
          />
          <SellerReviewModal
            visible={actions.reviewOpen}
            submitting={actions.submittingReview}
            sellerName={order.seller?.name}
            orderCode={order.orderCode}
            items={
              order.items.length > 0
                ? order.items.map((it) => ({ title: it.title, image: it.image, quantity: it.quantity }))
                : [{ title: order.product.title, image: order.product.image, quantity: order.quantity }]
            }
            rewardCoins={actions.reviewReward}
            onSubmit={actions.submitReview}
            onClose={actions.closeReview}
          />
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Flow 01 sits on white.
  screen: { flex: 1, backgroundColor: colors.white },
  content: { gap: 12, paddingTop: spacing.md, paddingHorizontal: spacing.gutter, paddingBottom: spacing.lg },
  issue: { textAlign: "center", color: colors.inkSoft, paddingVertical: spacing.sm },
  issueLink: { fontFamily: fonts.bold, color: colors.caramel },
});
