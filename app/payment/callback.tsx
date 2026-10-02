import { WaitingDots } from "@/components/_atomic/atoms";
import { Typography } from "@/components/ui/Typography";
import { useToast } from "@/contexts/ToastContext";
import {
  checkEsewaIntentStatus,
  clearPendingEsewaIntent,
  getPendingEsewaIntent,
  setEsewaConfirmActive,
} from "@/lib/payments/esewaIntent";
import { resetCheckout } from "@/store";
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
    // eSewa settlement isn't instant after the user confirms, so poll a few
    // times before giving up (status goes BOOKED → COMPLETE).
    const MAX_ATTEMPTS = 6;
    const DELAY_MS = 2500;
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

    const confirm = async () => {
      if (done.current) return;
      done.current = true;

      const booking = getPendingEsewaIntent();
      console.log("[eSewa] confirm start, pending booking:", booking);
      // No pending payment (e.g. cold start / already handled) — bail to Orders.
      if (!booking) {
        router.replace("/(tabs)/orders" as any);
        return;
      }

      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        try {
          const res = await checkEsewaIntentStatus(booking);
          console.log(`[eSewa] status attempt ${attempt}/${MAX_ATTEMPTS}:`, res);

          if (res.status === "SUCCESS") {
            clearPendingEsewaIntent();

            // ThriftCoin top-up: no order/checkout — just confirm the credit and
            // return to Earnings (or the campaign that sent them), both of which
            // refetch on focus.
            if (booking.kind === "coin") {
              const credited = res.coins ?? booking.coins ?? 0;
              toast.success(
                credited
                  ? `+${credited.toLocaleString()} Thrift Coin added!`
                  : "Thrift Coin added!",
              );
              router.dismissTo((booking.returnTo ?? "/(tabs)/earnings") as any);
              return;
            }

            // Product order.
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
            toast.error("Payment was not completed.");
            router.back();
            return;
          }
          // BOOKED / PENDING — keep waiting for settlement.
        } catch (e: any) {
          console.log(`[eSewa] status attempt ${attempt} error:`, e?.message);
        }
        if (attempt < MAX_ATTEMPTS) await sleep(DELAY_MS);
      }

      // Still not COMPLETE after retries — let the user try again.
      console.log("[eSewa] status not COMPLETE after retries");
      toast.info("Payment not confirmed yet. Finish it in the eSewa app.");
      router.back();
    };
    confirm();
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
