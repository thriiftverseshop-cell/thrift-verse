import { WaitingDots } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { useToast } from "@/contexts/ToastContext";
import { Events, track } from "@/lib/analytics/events";
import { trackPurchase } from "@/lib/analytics/purchase";
import {
  checkEsewaIntentStatus,
  clearPendingEsewaIntent,
  restorePendingEsewaIntent,
  setCoinTopupUnpaid,
  setEsewaConfirmActive,
} from "@/lib/payments/esewaIntent";
import { resetCheckout, store } from "@/store";
import { useAppDispatch } from "@/store/hooks";
import { useRouter } from "expo-router";
import React, { useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import { colors, fonts, shadows, spacing } from "@/constants/tokens";

/**
 * eSewa Intent return target. eSewa redirects here (via the deeplink we passed
 * as redirect_url) after the user finishes in the eSewa app. We confirm the
 * payment by polling our backend (which asks eSewa + creates the order on
 * COMPLETE), then route to the receipt. On failure/cancel we go back to the
 * checkout so the user can retry. The booking ids come from the module-level
 * pending-intent store (set by the launcher modal), since the deeplink can't
 * carry them.
 */
export default function PaymentCallbackScreen() {
  const router = useRouter();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const done = useRef(false);

  // Tell the launcher modal a confirm screen is active so it doesn't push another.
  useEffect(() => {
    setEsewaConfirmActive(true);
    return () => setEsewaConfirmActive(false);
  }, []);

  useEffect(() => {
    // Check twice, then give up: BOOKED means eSewa was never paid (closed or
    // abandoned), and more checks only keep the user waiting. PENDING means a
    // payment is actually going through, so that alone earns the longer wait.
    const BOOKED_ATTEMPTS = 2;
    const PENDING_ATTEMPTS = 6;
    const DELAY_MS = 2500;
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

    // Leaving this screen (start-up replacing it, the user backing out) stops
    // the checks, so a late result can't toast or navigate from elsewhere.
    let cancelled = false;

    const confirm = async () => {
      if (done.current) return;
      done.current = true;

      // Memory first; a coin top-up saved before Android closed the app also counts.
      const booking = await restorePendingEsewaIntent();
      if (cancelled) return;
      console.log("[eSewa] confirm start, pending booking:", booking);
      // No pending payment (e.g. cold start / already handled) — bail to Orders.
      if (!booking) {
        router.replace("/(tabs)/orders" as any);
        return;
      }

      // Every coin result goes back to where the top-up started — the
      // campaign form, which then shows paid or "Payment not complete" — never
      // to the buy screen still asking them to finish in eSewa.
      const coinHome = (booking.returnTo ?? "/(tabs)/earnings") as any;
      const coinUnpaid = (message: string) => {
        setCoinTopupUnpaid(true);
        toast.error(message);
        router.dismissTo(coinHome);
      };

      let maxAttempts = BOOKED_ATTEMPTS;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          const res = await checkEsewaIntentStatus(booking);
          if (cancelled) return;
          if (res.status === "PENDING") maxAttempts = PENDING_ATTEMPTS;
          console.log(`[eSewa] status attempt ${attempt}/${maxAttempts}:`, res);

          if (res.status === "SUCCESS") {
            clearPendingEsewaIntent();
            // Tracked here, not on the pay button: SUCCESS is the server's word
            // that eSewa settled (and, for an order, that the order now exists).
            track(Events.PAYMENT_SUCCESS, { payment_method: "esewa" });

            // ThriftCoin top-up: no order/checkout — just confirm the credit and
            // return to Earnings (or the campaign that sent them), both of which
            // refetch on focus.
            if (booking.kind === "coin") {
              track(Events.THRIFTCOIN_PURCHASED, { payment_method: "esewa" });
              // returnTo is only ever a campaign screen (safeCoinReturnTo).
              if (booking.returnTo) track(Events.CAMPAIGN_TOPUP_PAID);
              setCoinTopupUnpaid(false);
              const credited = res.coins ?? booking.coins ?? 0;
              toast.success(
                credited
                  ? `+${credited.toLocaleString()} Thrift Coin added!`
                  : "Thrift Coin added!",
              );
              router.dismissTo(coinHome);
              return;
            }

            // Product order. The listing is still the one checkout read.
            const listing = store.getState().products.selectedProduct;
            const product = listing?.id === booking.productId ? listing : null;
            if (res.orderId) {
              void trackPurchase({
                orderId: res.orderId,
                productIds: booking.productId ? [booking.productId] : [],
                sellerId: product?.store_id,
                value: booking.amount,
                quantity: booking.quantity ?? 1,
                paymentMethod: "esewa",
                category: product?.category,
                brand: product?.brand_name,
              });
            }
            dispatch(resetCheckout());
            toast.success("Payment successful — order placed!");
            // Mirror the COD/ThriftCoin checkout receipt nav (step3.tsx): dismiss
            // the checkout funnel back to the product, then show the receipt on
            // top — so Back from the receipt lands on the product, not checkout.
            if (res.orderId) {
              router.dismissTo(`/product/${booking.productId}` as any);
              // Guests and signed-in buyers share the same receipt; guests load
              // it via the public get_order_receipt RPC (see useOrderDetail).
              // from=checkout switches the receipt into celebration mode
              // (Back to Home, no Cancel Order).
              router.push(`/purchase/${res.orderId}?from=checkout` as any);
            } else {
              router.dismissTo("/(tabs)/orders" as any);
            }
            return;
          }
          if (
            res.status === "FAILED" ||
            res.status === "CANCELED" ||
            res.status === "REVERTED"
          ) {
            clearPendingEsewaIntent();
            track(res.status === "CANCELED" ? Events.PAYMENT_CANCELLED : Events.PAYMENT_FAILED, {
              payment_method: "esewa",
              error_code: res.status.toLowerCase(),
              error_category: "esewa",
              item_id: booking.productId,
            });
            if (booking.kind === "coin") {
              coinUnpaid("Payment not complete — nothing was charged. Load ThriftCoin again to continue.");
              return;
            }
            toast.error("Payment was not completed.");
            router.back();
            return;
          }
          // BOOKED / PENDING — keep waiting for settlement.
        } catch (e: any) {
          console.log(`[eSewa] status attempt ${attempt} error:`, e?.message);
        }
        if (attempt < maxAttempts) await sleep(DELAY_MS);
        if (cancelled) return;
      }

      // Still not COMPLETE after retries. Usually eSewa was closed without
      // paying. The booking is kept, so "I've paid — check again" can re-ask.
      console.log("[eSewa] status not COMPLETE after retries");
      track(Events.PAYMENT_UNCONFIRMED, { payment_method: "esewa" });
      if (booking.kind === "coin" && booking.returnTo) {
        coinUnpaid("Payment not complete. If you paid in eSewa, tap “I've paid — check again”.");
        return;
      }
      toast.info("Payment not confirmed yet. Finish it in the eSewa app.");
      if (router.canGoBack()) router.back();
      else router.replace((booking.kind === "coin" ? coinHome : "/(tabs)/orders") as any);
    };
    confirm();
    return () => {
      cancelled = true;
      // A re-run of this effect starts a fresh check instead of none.
      done.current = false;
    };
  }, [dispatch, router, toast]);

  return (
    <View style={styles.screen} accessibilityLiveRegion="polite">
      <View style={styles.logo}>
        <Typography variation="display" style={styles.logoText}>
          e
        </Typography>
      </View>
      {/* h2 = 20/26 · body-sm = 15/21 */}
      <Typography variation="h2" style={styles.title}>
        Confirming your payment…
      </Typography>
      <Typography variation="body-sm" style={styles.body}>
        Checking with eSewa. This can take a few seconds.
      </Typography>
      <View style={styles.dots}>
        <WaitingDots />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.white, paddingHorizontal: spacing.section },
  logo: { width: 84, height: 84, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: colors.esewa, boxShadow: shadows.L2 },
  logoText: { fontFamily: fonts.extrabold, color: colors.white },
  title: { marginTop: spacing.lg, textAlign: "center", fontFamily: fonts.extrabold, color: colors.ink },
  body: { marginTop: spacing.xs, textAlign: "center", color: colors.inkSoft },
  dots: { marginTop: spacing.lg },
});
