import type { SellerReviewSubmission } from "@/components/modals/SellerReviewModal";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { Events, track } from "@/lib/analytics/events";
import { cancelOrderByBuyer, getSellerReviewForOrder, getThriftcoinSettings, submitSellerReview } from "@/lib/database-helpers";
import type { OrderDetail } from "@/lib/types/order";
import dayjs from "dayjs";
import { useEffect, useRef, useState } from "react";

/**
 * What a buyer can do with their order: cancel (pending, not yet with NCM),
 * report an issue (completed NCM order, within 48 hours), and rate the seller
 * (completed — the modal opens once per visit if not yet reviewed). The RPCs
 * re-check every rule server-side; these only decide what's shown.
 */
export function usePurchaseActions(order: OrderDetail | null, loadOrder: () => void) {
  const { user, isGuest } = useAuth();
  const toast = useToast();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewReward, setReviewReward] = useState(100);
  const reviewPrompted = useRef(false);

  const ownsOrder =
    !!order && !isGuest && !!user?.email && order.type === "order" && user.email.toLowerCase() === order.buyer.email?.toLowerCase();

  const canCancel = ownsOrder && order.status === "pending" && !order.ncm?.orderId;
  const isPrepaid = !!order && !order.paidWithThriftcoin && !/cod|cash/i.test(order.payment.method || "");
  const withinRefundWindow = !!order && dayjs().diff(dayjs(order.completedAt || order.updatedAt), "hour") < 48;
  const canRequestRefund = ownsOrder && order.status === "completed" && !!order.ncm?.orderId && !order.refund && withinRefundWindow;
  const canReview = ownsOrder && order.status === "completed" && !!order.seller;

  useEffect(() => {
    if (!canReview || reviewPrompted.current || !order) return;
    reviewPrompted.current = true;
    let active = true;
    Promise.all([getSellerReviewForOrder(order.id), getThriftcoinSettings()]).then(([{ reviewed }, settings]) => {
      if (!active) return;
      setReviewReward(settings.reviewReward);
      if (!reviewed) setReviewOpen(true);
    });
    return () => {
      active = false;
    };
  }, [canReview, order]);

  const confirmCancel = async (reason: string | null) => {
    if (!order || cancelling) return;
    setCancelling(true);
    try {
      const result = await cancelOrderByBuyer(order.id, reason);
      setCancelOpen(false);
      if (result.success) {
        track(Events.ORDER_CANCELLED);
        toast.success(result.refundDue ? "Order cancelled — our team will process your refund" : "Order cancelled");
      } else {
        toast.error(result.error || "Couldn't cancel the order");
      }
      // Refetch either way: "no longer cancellable" means the screen was stale.
      loadOrder();
    } finally {
      setCancelling(false);
    }
  };

  const submitReview = async (review: SellerReviewSubmission) => {
    if (!order || submittingReview) return;
    setSubmittingReview(true);
    try {
      const result = await submitSellerReview({ orderId: order.id, rating: review.rating, comment: review.comment, tags: review.tags });
      if (result.success) {
        track(Events.SELLER_REVIEW_SUBMITTED);
        setReviewOpen(false);
        toast.success(result.coins > 0 ? `Thanks! You earned ${result.coins} coins` : "Thanks for your review!");
      } else if (result.alreadyReviewed) {
        setReviewOpen(false);
        toast.info("You've already reviewed this order");
      } else {
        toast.error(result.error || "Couldn't submit your review");
      }
    } finally {
      setSubmittingReview(false);
    }
  };

  return {
    canCancel,
    isPrepaid,
    canRequestRefund,
    cancelOpen,
    openCancel: () => setCancelOpen(true),
    closeCancel: () => setCancelOpen(false),
    cancelling,
    confirmCancel,
    reviewOpen,
    closeReview: () => setReviewOpen(false),
    submittingReview,
    reviewReward,
    submitReview,
  };
}
