import { BackTopBar, CircleIconButton, ContactCard, InfoCard, NoticeCard, TotalsCard } from "@/components/_atomic/molecules";
import { colors, spacing } from "@/constants/tokens";
import { useCourierComments } from "@/hooks/useCourierComments";
import { useCourierTimeline } from "@/hooks/useCourierTimeline";
import { useIsClosetLayout } from "@/hooks/useIsClosetLayout";
import { useSaleActions } from "@/hooks/useSaleActions";
import { Events, track } from "@/lib/analytics/events";
import { formatRupees } from "@/lib/format-currency";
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
import { SELLING_STEPS } from "@/lib/order-progress";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { RefreshControl, ScrollView, StatusBar, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CourierCommentsCard } from "../CourierCommentsCard";
import { CourierTrackingCard } from "../CourierTrackingCard";
import { OrderDetailStates } from "../OrderDetailStates";
import { OrderItemsCard } from "../OrderItemsCard";
import { OrderStatusHero } from "../OrderStatusHero";
import { RefundCaseCard } from "../RefundCaseCard";
import { SaleDock } from "../SaleDock";
import { SaleModals } from "../SaleModals";
import type { SaleDetailViewProps } from "./SaleDetailView.types";

/**
 * A seller's order: what to do next (ship-by, pickup, transit), NCM tracking
 * and messages, what sold and to whom, and what you earn. New sales dock
 * "Send to NCM".
 */
export function SaleDetailView({ detail }: SaleDetailViewProps) {
  const router = useRouter();
  const isClosetLayout = useIsClosetLayout();
  const { order } = detail;
  const actions = useSaleActions(order, detail.loadOrder);
  // Sync already reloads the order; it only needs the timeline refetched —
  // not a second order load, nor the messages (NCM allows ~200 calls a day).
  const [syncs, setSyncs] = useState(0);
  const tracking = useCourierTimeline(order?.ncm?.orderId, detail.refreshTrigger + syncs);
  const [messagesOpen, setMessagesOpen] = useState(false);
  const messages = useCourierComments(order?.ncm?.orderId, messagesOpen, detail.refreshTrigger);

  // Once per order per visit; the order reloads on focus and after each action.
  const openedId = useRef<string | null>(null);
  const orderId = order?.id;
  useEffect(() => {
    if (!orderId || openedId.current === orderId) return;
    openedId.current = orderId;
    track(Events.SELLER_ORDER_OPENED, { order_id: orderId });
  }, [orderId]);

  const pending = !!order && order.type === "order" && order.status === "pending";
  const canEdit = pending && !order?.ncm?.orderId;

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <StatusBar barStyle="dark-content" />
      <BackTopBar
        title="Sale details"
        onBack={() => router.back()}
        right={<CircleIconButton icon="help" onPress={() => actions.setShowGuideModal(true)} accessibilityLabel="How shipping works" />}
      />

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
              headline={orderHeadline(order, "seller")}
              code={displayOrderCode(order.orderCode)}
              placedOn={shortDate(order.createdAt)}
              steps={SELLING_STEPS}
            />
            {order.refund ? <RefundCaseCard refund={order.refund} role="seller" /> : null}
            {order.status === "cancelled" && order.cancellation?.reason ? (
              <NoticeCard tone="error" title="Why it was cancelled" lines={[order.cancellation.reason]} />
            ) : null}
            {order.ncm?.orderId ? (
              <>
                <CourierTrackingCard
                  role="seller"
                  ncmOrderId={order.ncm.orderId}
                  {...tracking}
                  paymentStatus={order.ncm.paymentStatus}
                  deliveryCharge={order.ncm.deliveryCharge}
                  onSync={async () => {
                    await actions.handleNCMSync();
                    setSyncs((n) => n + 1);
                  }}
                />
                <CourierCommentsCard open={messagesOpen} onToggle={() => setMessagesOpen((v) => !v)} {...messages} onSend={messages.send} />
              </>
            ) : null}

            <OrderItemsCard order={order} />
            <ContactCard
              label="Buyer"
              name={order.buyer.name}
              lines={[order.buyer.phone, order.buyer.email]}
              actions={
                order.type === "order"
                  ? [
                      { label: "Call", icon: "call", onPress: () => actions.handleContact("phone") },
                      { label: "Email", icon: "mail", onPress: () => actions.handleContact("email") },
                    ]
                  : []
              }
            />
            <InfoCard label="Ship to" title={addressLine(order.shipping.address) || "No address"} lines={[deliveryMethodLabel(order.shipping.method)]} />
            <InfoCard
              label="Payment"
              title={paymentLabel(order)}
              lines={[
                `Buyer paid ${formatRupees(order.payment.total)}${order.shipping.fee > 0 ? ` incl. ${formatRupees(order.shipping.fee)} delivery` : ""}`,
                transactionLine(order.payment.transactionCode),
              ]}
            />
            <TotalsCard {...orderMoney(order, "seller")} />
          </ScrollView>

          {pending ? (
            <SaleDock canEdit={canEdit} onEdit={() => actions.setShowEditModal(true)} onSendToNcm={() => actions.setShowNCMModal(true)} />
          ) : null}

          <SaleModals
            order={order}
            actions={actions}
            onEdited={detail.loadOrder}
            onShipped={() =>
              isClosetLayout ? router.replace("/my-orders?tab=selling" as never) : router.replace("/(tabs)/orders?filter=processing" as never)
            }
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
});
