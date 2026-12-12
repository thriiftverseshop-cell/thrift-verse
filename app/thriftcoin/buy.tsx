import { CoinsIcon, XIcon } from "@/components/icons";
import { Typography } from "@/components/ui/Typography";
import { useToast } from "@/contexts/ToastContext";
import { Events, track } from "@/lib/analytics/events";
import { getCurrentSession, getThriftcoinSettings } from "@/lib/database-helpers";
import {
  bookEsewaCoinTopup,
  clearPendingEsewaIntent,
  getPendingEsewaIntent,
  isEsewaConfirmActive,
  safeCoinReturnTo,
  setCoinTopupUnpaid,
  setPendingEsewaIntent,
} from "@/lib/payments/esewaIntent";
import * as ExpoLinking from "expo-linking";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Linking,
  Pressable,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "@/constants/tokens";

/** eSewa brand green. */
const ESEWA_GREEN = colors.esewa;
/** Thriftverse espresso / tan. */
const ESPRESSO = colors.ink;
const TAN = colors.amber;

/** Coin-value bounds (NPR), must match the web coin/book route. */
const MIN_BASE_NPR = 50;
const MAX_BASE_NPR = 50_000;

type Phase = "input" | "booking" | "waiting" | "error";

/**
 * Buy Thrift Coin with eSewa (top-up). The buyer enters a coin value in NPR; we
 * show the eSewa gateway fee added on top and the coins they'll get, then book
 * the payment server-side (bound to the signed-in user) and hand off to the
 * eSewa app. On return, `payment/callback` confirms the credit. Mirrors the
 * product eSewa launcher (`checkout/esewa-payment.tsx`).
 */
export default function BuyThriftCoinScreen() {
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  // Set when a campaign opens this screen, so a successful top-up goes back
  // to the campaign instead of Earnings.
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();

  const [phase, setPhase] = useState<Phase>("input");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [amountText, setAmountText] = useState("");
  const [coinsPerNpr, setCoinsPerNpr] = useState(100);
  const [gatewayFeePercent, setGatewayFeePercent] = useState(2);
  const deeplinkRef = useRef<string | null>(null);

  // Load the economy settings for the live preview.
  useEffect(() => {
    getThriftcoinSettings().then((s) => {
      setCoinsPerNpr(s.coinsPerNpr);
      setGatewayFeePercent(s.gatewayFeePercent);
    });
  }, []);

  const baseNpr = Math.round(Number(amountText)) || 0;

  // Live quote — mirrors the server math so the buyer sees the real numbers.
  const quote = useMemo(() => {
    const feeRate = gatewayFeePercent / 100;
    const coins = Math.round(baseNpr * coinsPerNpr);
    const total =
      feeRate > 0 && feeRate < 1 ? Math.ceil(baseNpr / (1 - feeRate)) : baseNpr;
    return { coins, total, fee: total - baseNpr };
  }, [baseNpr, coinsPerNpr, gatewayFeePercent]);

  const inRange = baseNpr >= MIN_BASE_NPR && baseNpr <= MAX_BASE_NPR;

  const startTopup = useCallback(async () => {
    if (!inRange) {
      toast.error(`Enter an amount between Rs${MIN_BASE_NPR} and Rs${MAX_BASE_NPR}.`);
      return;
    }
    setPhase("booking");
    setErrorMsg(null);
    try {
      const session = await getCurrentSession();
      if (!session.success || !session.data?.access_token) {
        throw new Error("Please sign in to buy Thrift Coin.");
      }

      const booking = await bookEsewaCoinTopup({
        baseNpr,
        accessToken: session.data.access_token,
        redirectUrl: ExpoLinking.createURL("payment/callback"),
      });
      deeplinkRef.current = booking.deeplink;
      setPendingEsewaIntent({
        kind: "coin",
        bookingId: booking.bookingId,
        correlationId: booking.correlationId,
        coins: booking.coins,
        returnTo: safeCoinReturnTo(returnTo),
      });
      setPhase("waiting");
      track(Events.PAYMENT_STARTED, { payment_method: "esewa" });
      await Linking.openURL(booking.deeplink);
    } catch (e: any) {
      track(Events.PAYMENT_FAILED, {
        payment_method: "esewa",
        error_code: typeof e?.code === "string" ? e.code : "booking_failed",
        error_category: "booking",
        source: "thriftcoin_topup",
      });
      setErrorMsg(e?.message ?? "Couldn’t start Thrift Coin purchase.");
      setPhase("error");
    }
  }, [baseNpr, inRange, toast, returnTo]);

  // When the app returns to the foreground from eSewa, go to the confirm screen
  // (guarded so we don't push a second callback if the deeplink already did).
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active" && getPendingEsewaIntent() && !isEsewaConfirmActive()) {
        router.push("/payment/callback" as any);
      }
    });
    return () => sub.remove();
  }, [router]);

  const reopen = () => {
    if (deeplinkRef.current) Linking.openURL(deeplinkRef.current);
  };
  const confirm = () => router.push("/payment/callback" as any);
  const cancel = () => {
    // Closing while eSewa is open abandons that payment: the campaign card
    // shows "Payment not complete" rather than a fresh Load button.
    if (phase === "waiting") {
      setCoinTopupUnpaid(true);
      track(Events.PAYMENT_CANCELLED, { payment_method: "esewa" });
    }
    clearPendingEsewaIntent();
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/earnings" as any);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      {/* Header */}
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
              width: 24,
              height: 24,
              borderRadius: 12,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: TAN,
            }}
          >
            <CoinsIcon width={14} height={14} color={ESPRESSO} />
          </View>
          <Typography variation="h4" style={{ color: ESPRESSO }}>
            Buy Thrift Coin
          </Typography>
        </View>
        <Pressable
          onPress={cancel}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Cancel"
          style={{
            width: 32,
            height: 32,
            borderRadius: 16,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: colors.canvasSunk,
          }}
        >
          <XIcon width={16} height={16} color={ESPRESSO} />
        </Pressable>
      </View>

      {phase === "input" ? (
        <View style={{ flex: 1, paddingHorizontal: 24, paddingTop: 28 }}>
          <Typography variation="body-sm" style={{ color: colors.inkSoft }}>
            Amount (NPR)
          </Typography>
          <TextInput
            value={amountText}
            onChangeText={(t) => setAmountText(t.replace(/[^0-9]/g, ""))}
            keyboardType="number-pad"
            placeholder="0"
            placeholderTextColor={colors.lineStrong}
            autoFocus
            style={{
              marginTop: 6,
              borderWidth: 1,
              borderColor: colors.lineStrong,
              borderRadius: 12,
              paddingHorizontal: 16,
              paddingVertical: 14,
              fontSize: 22,
              color: ESPRESSO,
            }}
          />

          {/* Live quote */}
          <View
            style={{
              marginTop: 20,
              backgroundColor: colors.canvas,
              borderRadius: 16,
              padding: 16,
              gap: 10,
            }}
          >
            <Row label="Coin value" value={`Rs ${baseNpr.toLocaleString()}`} />
            <Row
              label={`Gateway fee (${gatewayFeePercent}%)`}
              value={`Rs ${quote.fee.toLocaleString()}`}
            />
            <View style={{ height: 1, backgroundColor: colors.line }} />
            <Row
              label="Total to pay"
              value={`Rs ${quote.total.toLocaleString()}`}
              bold
            />
            <Row
              label="You'll get"
              value={`${quote.coins.toLocaleString()} Thrift Coin`}
              accent
            />
          </View>

          <Typography
            variation="caption"
            style={{ marginTop: 12, color: colors.inkFaint, textAlign: "center" }}
          >
            The {gatewayFeePercent}% gateway fee covers eSewa’s charge. Min Rs
            {MIN_BASE_NPR}, max Rs{MAX_BASE_NPR.toLocaleString()}.
          </Typography>

          <Pressable
            onPress={startTopup}
            disabled={!inRange}
            style={{
              marginTop: 24,
              paddingVertical: 14,
              borderRadius: 12,
              alignItems: "center",
              backgroundColor: inRange ? ESEWA_GREEN : colors.successFill,
            }}
          >
            <Typography variation="button" style={{ color: colors.white }}>
              Pay with eSewa
            </Typography>
          </Pressable>
        </View>
      ) : (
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
              <Typography variation="h4" style={{ color: ESPRESSO }}>
                Couldn’t start purchase
              </Typography>
              <Typography
                variation="body-sm"
                style={{ marginTop: 8, color: colors.inkSoft, textAlign: "center" }}
              >
                {errorMsg}
              </Typography>
              <Pressable onPress={() => setPhase("input")} style={primaryBtn}>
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
                style={{ color: ESPRESSO, textAlign: "center" }}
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
      )}
    </View>
  );
}

function Row({
  label,
  value,
  bold,
  accent,
}: {
  label: string;
  value: string;
  bold?: boolean;
  accent?: boolean;
}) {
  return (
    <View
      style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}
    >
      <Typography variation="body-sm" style={{ color: colors.inkSoft }}>
        {label}
      </Typography>
      <Typography
        variation={bold || accent ? "body" : "body-sm"}
        style={{
          color: accent ? TAN : ESPRESSO,
          fontWeight: bold || accent ? "700" : "500",
        }}
      >
        {value}
      </Typography>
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
