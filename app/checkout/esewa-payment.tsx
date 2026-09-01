import { XIcon } from "@/components/icons";
import { Typography } from "@/components/ui/Typography";
import { useToast } from "@/contexts/ToastContext";
import {
  bookEsewaIntent,
  clearPendingEsewaIntent,
  getPendingEsewaIntent,
  isEsewaConfirmActive,
  setPendingEsewaIntent,
} from "@/lib/payments/esewaIntent";
import { ShippingOption } from "@/lib/validations/checkout";
import * as ExpoLinking from "expo-linking";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Linking,
  Pressable,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "@/constants/tokens";

/** eSewa brand green. */
const ESEWA_GREEN = colors.esewa;

type Phase = "booking" | "waiting" | "error";

/**
 * eSewa Intent (app-to-app) launcher, presented as a full-screen modal.
 *
 * It books the payment server-side (Access Key never ships in the app), stores
 * the booking in the shared pending-intent store, and hands off to the eSewa app
 * via the returned deeplink. eSewa then redirects back to `payment/callback`
 * (our deeplink), which confirms the result and routes to the receipt. A manual
 * "I've completed payment" button covers cases where the auto-return deeplink
 * doesn't fire (e.g. Expo Go). Runs in Expo Go — just Linking + fetch.
 */
export default function EsewaPaymentScreen() {
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();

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
  }>();

  const [phase, setPhase] = useState<Phase>("booking");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const deeplinkRef = useRef<string | null>(null);

  const startBooking = useCallback(async () => {
    setPhase("booking");
    setErrorMsg(null);
    try {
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
        // App deeplink so eSewa returns the user to payment/callback in-app
        // (exp://… in Expo Go, thriftverse://… in a dev/standalone build).
        redirectUrl: ExpoLinking.createURL("payment/callback"),
      });
      deeplinkRef.current = booking.deeplink;
      setPendingEsewaIntent({
        kind: "order",
        bookingId: booking.bookingId,
        correlationId: booking.correlationId,
        productId: params.productId,
      });
      setPhase("waiting");
      await Linking.openURL(booking.deeplink);
    } catch (e: any) {
      setErrorMsg(e?.message ?? "Couldn’t start eSewa payment.");
      setPhase("error");
    }
    // params are stable for the life of this screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    startBooking();
  }, [startBooking]);

  // When the app returns to the foreground from eSewa, go to the confirm screen.
  // This is the reliable trigger (the redirect deeplink may not auto-navigate in
  // Expo Go). Guarded so we don't push a second callback if the deeplink already
  // navigated there.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (
        s === "active" &&
        getPendingEsewaIntent() &&
        !isEsewaConfirmActive()
      ) {
        router.push("/payment/callback" as any);
      }
    });
    return () => sub.remove();
  }, [router]);

  const reopen = () => {
    if (deeplinkRef.current) Linking.openURL(deeplinkRef.current);
  };

  // Go to the confirmation screen (also reached automatically via eSewa's
  // redirect_url deeplink; this button is the fallback when that doesn't fire).
  const confirm = () => router.push("/payment/callback" as any);

  const cancel = () => {
    clearPendingEsewaIntent();
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/orders" as any);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      {/* eSewa-branded header with our own Close control. */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: 16,
          paddingTop: insets.top + 10,
          paddingBottom: 12,
          borderBottomWidth: 1,
          borderBottomColor: colors.canvasSunk,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View
            style={{
              width: 10,
              height: 10,
              borderRadius: 5,
              backgroundColor: ESEWA_GREEN,
            }}
          />
          <Typography variation="h4" style={{ color: ESEWA_GREEN }}>
            Pay with eSewa
          </Typography>
        </View>
        <Pressable
          onPress={cancel}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Cancel payment"
          style={{
            width: 32,
            height: 32,
            borderRadius: 16,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: colors.canvasSunk,
          }}
        >
          <XIcon width={16} height={16} color={colors.ink} />
        </Pressable>
      </View>

      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          paddingHorizontal: 32,
        }}
      >
        {phase === "error" ? (
          <>
            <Typography variation="h4" style={{ color: colors.ink }}>
              Couldn’t start payment
            </Typography>
            <Typography
              variation="body-sm"
              style={{ marginTop: 8, color: colors.inkSoft, textAlign: "center" }}
            >
              {errorMsg}
            </Typography>
            <Pressable onPress={startBooking} style={primaryBtn}>
              <Typography variation="button" style={{ color: colors.white }}>
                Try again
              </Typography>
            </Pressable>
          </>
        ) : phase === "booking" ? (
          <>
            <ActivityIndicator size="large" color={ESEWA_GREEN} />
            <Typography
              variation="body-sm"
              style={{ marginTop: 12, color: colors.inkSoft }}
            >
              Opening eSewa…
            </Typography>
          </>
        ) : (
          // waiting
          <>
            <Typography
              variation="h4"
              style={{ color: colors.ink, textAlign: "center" }}
            >
              Complete your payment in eSewa
            </Typography>
            <Typography
              variation="body-sm"
              style={{ marginTop: 8, color: colors.inkSoft, textAlign: "center" }}
            >
              Finish the payment in the eSewa app. If it doesn’t bring you back
              automatically, tap below.
            </Typography>
            <Pressable onPress={confirm} style={primaryBtn}>
              <Typography variation="button" style={{ color: colors.white }}>
                I’ve completed payment
              </Typography>
            </Pressable>
            <Pressable onPress={reopen} style={secondaryBtn}>
              <Typography variation="button" style={{ color: ESEWA_GREEN }}>
                Open eSewa again
              </Typography>
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}

const primaryBtn = {
  marginTop: 24,
  paddingHorizontal: 28,
  paddingVertical: 12,
  borderRadius: 12,
  backgroundColor: ESEWA_GREEN,
} as const;

const secondaryBtn = {
  marginTop: 12,
  paddingHorizontal: 28,
  paddingVertical: 12,
  borderRadius: 12,
  borderWidth: 1,
  borderColor: ESEWA_GREEN,
} as const;
