import { CancelOrderModal } from "@/components/modals/CancelOrderModal";
import {
  SellerReviewModal,
  type SellerReviewSubmission,
} from "@/components/modals/SellerReviewModal";
import { ScreenHeader } from "@/components/navigation/ScreenHeader";
import {
  OrderDetailError,
  OrderDetailLoading,
} from "@/components/order-detail/OrderDetailFallback";
import { PurchaseDetailBody } from "@/components/purchase/PurchaseDetailBody";
import { PurchaseReceiptActions } from "@/components/purchase/PurchaseReceiptActions";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import {
  cancelOrderByBuyer,
  getSellerReviewForOrder,
  getThriftcoinSettings,
  submitSellerReview,
} from "@/lib/database-helpers";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import dayjs from "dayjs";
import React, { useCallback, useEffect, useRef, useState } from "react";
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

  console.log("order======>", order?.id);

  // Seller review ("Rate your seller") — shown once when a completed order is
  // opened by its buyer and hasn't been reviewed yet.
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewReward, setReviewReward] = useState(100);
  // Guards the one-time auto-open per screen mount, independent of re-renders.
  const reviewPrompted = useRef(false);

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

  // Reviewable = the logged-in buyer's own completed order that still has a
  // seller to rate. The submit_seller_review RPC re-enforces all of this
  // server-side (and one-review-per-order) — this only gates the modal.
  const canReview =
    !!order &&
    !isGuest &&
    !!user?.email &&
    order.type === "order" &&
    order.status === "completed" &&
    !!order.seller &&
    user.email.toLowerCase() === order.buyer.email?.toLowerCase();

  // Auto-open the review modal once per mount: only after confirming the order
  // hasn't already been reviewed. Also loads the admin-configured reward amount.
  useEffect(() => {
    if (!canReview || reviewPrompted.current || !order) return;
    reviewPrompted.current = true;
    let active = true;
    (async () => {
      const [{ reviewed }, settings] = await Promise.all([
        getSellerReviewForOrder(order.id),
        getThriftcoinSettings(),
      ]);
      if (!active) return;
      setReviewReward(settings.reviewReward);
      if (!reviewed) setShowReviewModal(true);
    })();
    return () => {
      active = false;
    };
  }, [canReview, order]);

  const handleSubmitReview = async (review: SellerReviewSubmission) => {
    if (!order || submittingReview) return;
    setSubmittingReview(true);
    try {
      const result = await submitSellerReview({
        orderId: order.id,
        rating: review.rating,
        comment: review.comment,
        tags: review.tags,
      });
      if (result.success) {
        setShowReviewModal(false);
        toast.success(
          result.coins > 0
            ? `Thanks! You earned ${result.coins} points`
            : "Thanks for your review!",
        );
      } else if (result.alreadyReviewed) {
        setShowReviewModal(false);
        toast.info("You've already reviewed this order");
      } else {
        toast.error(result.error || "Couldn't submit your review");
      }
    } finally {
      setSubmittingReview(false);
    }
  };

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
          <SellerReviewModal
            visible={showReviewModal}
            submitting={submittingReview}
            sellerName={order.seller?.name}
            orderCode={order.orderCode}
            items={
              order.items.length > 0
                ? order.items.map((it) => ({
                    title: it.title,
                    image: it.image,
                    quantity: it.quantity,
                  }))
                : [
                    {
                      title: order.product.title,
                      image: order.product.image,
                      quantity: order.quantity,
                    },
                  ]
            }
            rewardCoins={reviewReward}
            onSubmit={handleSubmitReview}
            onClose={() => setShowReviewModal(false)}
          />
        </>
      )}
    </View>
  );
}
