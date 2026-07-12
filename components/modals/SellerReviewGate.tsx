import {
  SellerReviewModal,
  type SellerReviewSubmission,
} from "@/components/modals/SellerReviewModal";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import {
  getThriftcoinSettings,
  getUnreviewedCompletedOrders,
  submitSellerReview,
  type UnreviewedOrderSummary,
} from "@/lib/database-helpers";
import { usePathname } from "expo-router";
import React, { useEffect, useRef, useState } from "react";

/**
 * App-open "Rate your seller" prompt. Mounted once at the root (next to
 * PhoneRequiredGate). When a signed-in buyer opens the app and has a completed
 * order they haven't reviewed, this surfaces the review modal for the most
 * recent such order — so they don't have to open the order to be asked.
 *
 * Design:
 *   - One order = one seller, so a multi-product order is asked about ONCE,
 *     with all its items shown for context (see getUnreviewedCompletedOrders).
 *   - We prompt for a single order per app launch (the newest unreviewed one).
 *     A skipped order surfaces again on the next launch until it's reviewed.
 *   - The submit_seller_review RPC re-enforces buyer identity, completed status,
 *     one-review-per-order, and the reward — this is only the UI trigger.
 */
export function SellerReviewGate() {
  const { user, isGuest } = useAuth();
  const toast = useToast();
  const pathname = usePathname();

  const [pending, setPending] = useState<UnreviewedOrderSummary | null>(null);
  const [visible, setVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [reviewReward, setReviewReward] = useState(100);

  // Runs the check once per app launch, keyed by the signed-in buyer.
  const checkedFor = useRef<string | null>(null);

  const email = user?.email?.toLowerCase() ?? null;
  // Don't interrupt auth or an in-progress checkout with a review prompt.
  const onBlockedRoute =
    !!pathname &&
    (pathname.startsWith("/(auth)") ||
      pathname.includes("signup") ||
      pathname.includes("/checkout"));

  useEffect(() => {
    if (!email || isGuest || onBlockedRoute) return;
    if (checkedFor.current === email) return;
    checkedFor.current = email;

    let active = true;
    (async () => {
      const [orders, settings] = await Promise.all([
        getUnreviewedCompletedOrders(email),
        getThriftcoinSettings(),
      ]);
      if (!active || orders.length === 0) return;
      setReviewReward(settings.reviewReward);
      setPending(orders[0]);
      setVisible(true);
    })();
    return () => {
      active = false;
    };
  }, [email, isGuest, onBlockedRoute]);

  const handleSubmit = async (review: SellerReviewSubmission) => {
    if (!pending || submitting) return;
    setSubmitting(true);
    try {
      const result = await submitSellerReview({
        orderId: pending.id,
        rating: review.rating,
        comment: review.comment,
        tags: review.tags,
      });
      if (result.success) {
        setVisible(false);
        toast.success(
          result.coins > 0
            ? `Thanks! You earned ${result.coins} points`
            : "Thanks for your review!",
        );
      } else if (result.alreadyReviewed) {
        setVisible(false);
      } else {
        toast.error(result.error || "Couldn't submit your review");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!pending) return null;

  return (
    <SellerReviewModal
      visible={visible}
      submitting={submitting}
      sellerName={pending.sellerName}
      orderCode={pending.orderCode}
      items={pending.items}
      rewardCoins={reviewReward}
      onSubmit={handleSubmit}
      onClose={() => setVisible(false)}
    />
  );
}

export default SellerReviewGate;
