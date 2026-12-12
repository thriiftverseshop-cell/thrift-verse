import { EsewaHandoff, type EsewaPhase } from "@/components/checkout-flow";
import { useToast } from "@/contexts/ToastContext";
import { Events, track } from "@/lib/analytics/events";
import {
  bookEsewaIntent,
  clearPendingEsewaIntent,
  getPendingEsewaIntent,
  isEsewaConfirmActive,
  setPendingEsewaIntent,
} from "@/lib/payments/esewaIntent";
import { isOfferGoneError } from "@/lib/price-offer-rules";
import type { ShippingOption } from "@/lib/validations/checkout";
import { resetCheckout } from "@/store";
import { useAppDispatch } from "@/store/hooks";
import * as ExpoLinking from "expo-linking";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Linking } from "react-native";

/**
 * eSewa Intent (app-to-app) hand-off, presented as a full-screen modal
 * (Flow 03 E). Books the payment server-side (the Access Key never ships in
 * the app), stores the booking in the pending-intent store, and opens the
 * eSewa app via the returned deeplink. eSewa redirects back to
 * payment/callback, which confirms and routes to the receipt. Returning to
 * the app also goes there — whichever fires first, guarded against double
 * pushes — and "I've completed payment" is the manual fallback.
 *
 * `priceOfferId` (Make an offer) books at the accepted offer's price; if the
 * server says the deal is gone, the buyer goes back to the product page.
 */
export default function EsewaPaymentScreen() {
  const router = useRouter();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const params = useLocalSearchParams<{
    productId: string;
    quantity: string;
    shippingOption: ShippingOption;
    buyerName: string;
    buyerEmail: string;
    buyerPhone: string;
    street: string;
    city: string;
    district: string;
    buyerNotes?: string;
    offerCode?: string;
    platformOfferCode?: string;
    priceOfferId?: string;
    amount?: string;
  }>();

  const [phase, setPhase] = useState<EsewaPhase>("booking");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const deeplinkRef = useRef<string | null>(null);

  // Books the payment server-side (no state here), then opens the eSewa app —
  // unless the screen was closed while booking, when it must not re-arm the
  // intent onClose just cleared or open eSewa for a cancelled checkout.
  const bookAndOpen = useCallback(async (isActive: () => boolean) => {
    const booking = await bookEsewaIntent({
      productId: params.productId,
      quantity: Number(params.quantity ?? "1"),
      shippingOption: params.shippingOption,
      buyerName: params.buyerName,
      buyerEmail: params.buyerEmail,
      buyerPhone: params.buyerPhone,
      street: params.street,
      city: params.city,
      district: params.district,
      buyerNotes: params.buyerNotes,
      offerCode: params.offerCode ?? null,
      platformOfferCode: params.platformOfferCode ?? null,
      priceOfferId: params.priceOfferId ?? null,
      // exp://… in Expo Go, thriftverse://… in a dev or store build.
      redirectUrl: ExpoLinking.createURL("payment/callback"),
    });
    if (!isActive()) return;
    deeplinkRef.current = booking.deeplink;
    setPendingEsewaIntent({
      kind: "order",
      bookingId: booking.bookingId,
      correlationId: booking.correlationId,
      productId: params.productId,
      amount: params.amount ? Number(params.amount) : undefined,
      quantity: Number(params.quantity ?? "1"),
    });
    await Linking.openURL(booking.deeplink);
    // params are stable for the life of this screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Starts a booking; `attempt` changes on Try again. State is set only in
  // the promise callbacks, and ignored once the screen has gone.
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    bookAndOpen(() => active).then(
      () => {
        if (!active) return;
        // Booked server-side and the eSewa app opened; payment/callback reports the outcome.
        track(Events.PAYMENT_STARTED, { payment_method: "esewa" });
        setPhase("waiting");
      },
      (e: any) => {
        if (!active) return;
        track(Events.PAYMENT_FAILED, {
          payment_method: "esewa",
          error_code: typeof e?.code === "string" ? e.code : "booking_failed",
          error_category: "booking",
          item_id: params.productId,
        });
        if (params.priceOfferId && isOfferGoneError(e?.code)) {
          // The deal can't be bought any more; full price is their choice from the product page.
          toast.error(e.message);
          clearPendingEsewaIntent();
          dispatch(resetCheckout());
          router.dismissTo(`/product/${params.productId}` as never);
          return;
        }
        setErrorMessage(e?.message ?? "Couldn't start the eSewa payment.");
        setPhase("error");
      },
    );
    return () => {
      active = false;
    };
    // params, toast and router are stable for the life of this screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookAndOpen, attempt]);

  // Back from eSewa → confirm, unless the redirect deeplink already opened the callback.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active" && getPendingEsewaIntent() && !isEsewaConfirmActive()) {
        router.push("/payment/callback" as never);
      }
    });
    return () => sub.remove();
  }, [router]);

  return (
    <EsewaHandoff
      phase={phase}
      amount={Number(params.amount ?? 0)}
      errorMessage={errorMessage}
      onClose={() => {
        // Closing while eSewa is open abandons that payment.
        if (phase === "waiting") track(Events.PAYMENT_CANCELLED, { payment_method: "esewa" });
        clearPendingEsewaIntent();
        if (router.canGoBack()) router.back();
        else router.replace("/(tabs)/home" as never);
      }}
      onConfirm={() => router.push("/payment/callback" as never)}
      onReopen={() => {
        if (deeplinkRef.current) Linking.openURL(deeplinkRef.current).catch(() => {});
      }}
      onRetry={() => {
        setPhase("booking");
        setErrorMessage(null);
        setAttempt((n) => n + 1);
      }}
    />
  );
}
