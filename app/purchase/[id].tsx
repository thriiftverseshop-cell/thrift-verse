import { CancelOrderModal } from "@/components/modals/CancelOrderModal";
import { ScreenHeader } from "@/components/navigation/ScreenHeader";
import {
  OrderDetailError,
  OrderDetailLoading,
} from "@/components/order-detail/OrderDetailFallback";
import { PurchaseDetailBody } from "@/components/purchase/PurchaseDetailBody";
import { PurchaseReceiptActions } from "@/components/purchase/PurchaseReceiptActions";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { cancelOrderByBuyer } from "@/lib/database-helpers";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import dayjs from "dayjs";
import React, { useCallback, useRef, useState } from "react";
import { View } from "react-native";
import { useOrderDetail } from "../order/hooks/useOrderDetail";

/**
 * Purchase detail for buyers. Reuses useOrderDetail (getOrderById), which
 * returns the buyer's own order thanks to the "buyers can view their own
 * orders" RLS policy (migration 011).
 *
 * The screen serves two contexts, distinguished by the from=checkout param:
 *   - Checkout completion (step3 / eSewa callback): celebration receipt —
 *     Download / Share / Back to Home, no Cancel Order.
 *   - Purchases list (orders tab): order management — Download / Share /
 *     Cancel Order (while still cancellable), no Back to Home.
 */
export default function PurchaseDetailScreen() {
  const { order, loading, refreshing, refreshTrigger, loadOrder, onRefresh } =
    useOrderDetail();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const fromCheckout = from === "checkout";
  const { user, isGuest } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  // Reload the order when returning to this screen (e.g. after submitting a
  // refund request on the dedicated /refund screen) so the status + refund
  // case reflect immediately. Skip the first focus — useOrderDetail already
  // loads on mount.
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      loadOrder();
    }, [loadOrder]),
  );

  // Cancellable = the logged-in buyer's own real order, still pending and not
  // yet sent to NCM. The cancel_order_by_buyer RPC re-enforces all of this
  // server-side — this only decides whether to show the button.
  const canCancel =
    !!order &&
    !isGuest &&
    !!user?.email &&
    order.type === "order" &&
    order.status === "pending" &&
    !order.ncm?.orderId &&
    user.email.toLowerCase() === order.buyer.email?.toLowerCase();

  const isPrepaid =
    !!order &&
    !order.paidWithThriftcoin &&
    !/cod|cash/i.test(order.payment.method || "");

  // Refundable = the logged-in buyer's own completed NCM order, within 2 days
  // of delivery, with no refund request yet. The request_refund_by_buyer RPC
  // re-enforces all of this server-side — this only decides button visibility.
  const withinRefundWindow =
    !!order &&
    dayjs().diff(dayjs(order.completedAt || order.updatedAt), "hour") < 48;
  const canRequestRefund =
    !!order &&
    !isGuest &&
    !!user?.email &&
    order.type === "order" &&
    order.status === "completed" &&
    !!order.ncm?.orderId &&
    !order.refund &&
    withinRefundWindow &&
    user.email.toLowerCase() === order.buyer.email?.toLowerCase();

  const handleConfirmCancel = async (reason: string | null) => {
    if (!order || cancelling) return;
    setCancelling(true);
    try {
      const result = await cancelOrderByBuyer(order.id, reason);
      if (result.success) {
        setShowCancelModal(false);
        toast.success(
          result.refundDue
            ? "Order cancelled — our team will process your refund"
            : "Order cancelled",
        );
      } else {
        setShowCancelModal(false);
        toast.error(result.error || "Failed to cancel order");
      }
      // Refetch either way: a "no longer cancellable" error means the screen
      // was stale (e.g. the seller just shipped it).
      loadOrder();
    } finally {
      setCancelling(false);
    }
  };

  return (
    <View className="flex-1 bg-[#FAF7F2]">
      <ScreenHeader title="Purchase Details" showBackButton />

      {loading ? (
        <OrderDetailLoading />
      ) : !order ? (
        <OrderDetailError />
      ) : (
        <>
          <PurchaseDetailBody
            order={order}
            refreshing={refreshing}
            refreshTrigger={refreshTrigger}
            onRefresh={onRefresh}
            canRequestRefund={canRequestRefund && !fromCheckout}
            onRequestRefund={() =>
              order && router.push(`/refund/${order.id}` as never)
            }
          />
          <PurchaseReceiptActions
            order={order}
            showBackToHome={fromCheckout}
            canCancel={canCancel && !fromCheckout}
            onCancelOrder={() => setShowCancelModal(true)}
          />
          <CancelOrderModal
            visible={showCancelModal}
            submitting={cancelling}
            prepaid={isPrepaid}
            onConfirm={handleConfirmCancel}
            onClose={() => setShowCancelModal(false)}
          />
        </>
      )}
    </View>
  );
}
