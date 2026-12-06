import { CalloutCard, CoinNote, RadioCard } from "@/components/_atomic/molecules";
import { Typography } from "@/components/ui/Typography";
import { colors, fonts, spacing } from "@/constants/tokens";
import { Events, track } from "@/lib/analytics/events";
import { formatRupees } from "@/lib/format-currency";
import { freeDeliveryApplies } from "@/lib/free-delivery";
import { type CheckoutForm, type PaymentMethod, SHIPPING_FEES, type ShippingOption } from "@/lib/validations/checkout";
import React, { useEffect } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { StyleSheet, View } from "react-native";
import type { DeliveryPaymentFormProps } from "./DeliveryPaymentForm.types";

const DELIVERY: { value: ShippingOption; title: string; subtitle: string }[] = [
  { value: "home", title: "Home delivery", subtitle: "NCM to your door · 2–3 days" },
  { value: "branch", title: "Branch pickup", subtitle: "Collect from your nearest NCM branch" },
];

/**
 * Checkout step 2 (Flow 03 C): delivery first, then payment. Thrift Coins
 * stays visible when unaffordable, with the maths, and drops a stale
 * selection automatically. Guests see why signing in pays instead.
 */
export function DeliveryPaymentForm({ totals, campaign, unlockAmount, coinBalance, ratesLoaded, isGuest, onSignInToEarn }: DeliveryPaymentFormProps) {
  const { control, setValue, formState } = useFormContext<CheckoutForm>();
  const shipping = useWatch({ control, name: "shipping" }) as ShippingOption | undefined;
  const payment = useWatch({ control, name: "payment" }) as PaymentMethod | undefined;
  const canAffordCoins = totals.coinCost > 0 && coinBalance >= totals.coinCost;

  const pick = (name: "shipping" | "payment", value: string) =>
    setValue(name, value as never, { shouldValidate: true, shouldDirty: true });
  const pickPayment = (method: "cod" | "esewa" | "thriftcoin") => {
    pick("payment", method);
    track(Events.PAYMENT_METHOD_SELECTED, { payment_method: method });
  };

  // A shipping change can make coins unaffordable — never leave an unpayable choice selected.
  // Only against the real rate: the placeholder can make a returning buyer's coins look short.
  useEffect(() => {
    if (ratesLoaded && payment === "thriftcoin" && !canAffordCoins) setValue("payment", undefined as never, { shouldValidate: false });
  }, [ratesLoaded, payment, canAffordCoins, setValue]);

  const earnMethod = payment === "esewa" ? "eSewa" : "cash on delivery";

  return (
    <View style={styles.form}>
      {/* overline = 11/14 caps */}
      <Typography variation="overline" style={styles.section}>
        How should we send it?
      </Typography>
      {DELIVERY.map((option) => {
        const free = freeDeliveryApplies(campaign, option.value, totals.subtotal);
        return (
          <RadioCard
            key={option.value}
            title={option.title}
            subtitle={option.subtitle}
            selected={shipping === option.value}
            onPress={() => pick("shipping", option.value)}
            trailing={
              <View style={styles.fee}>
                {free ? <Typography variation="caption" style={styles.struck}>{formatRupees(SHIPPING_FEES[option.value])}</Typography> : null}
                {/* h5 = 15/21 */}
                <Typography variation="h5" style={free ? styles.free : styles.price}>
                  {free ? "FREE" : `+ ${formatRupees(SHIPPING_FEES[option.value])}`}
                </Typography>
              </View>
            }
          />
        );
      })}
      {unlockAmount > 0 ? (
        <Typography variation="caption" style={styles.hint}>
          Add {formatRupees(unlockAmount)} more for free delivery.
        </Typography>
      ) : null}
      {formState.errors.shipping?.message ? <Typography variation="caption" style={styles.error}>{formState.errors.shipping.message}</Typography> : null}

      <Typography variation="overline" style={[styles.section, styles.sectionGap]}>
        Payment method
      </Typography>
      <RadioCard title="Cash on delivery" subtitle="Pay when your order arrives" selected={payment === "cod"} onPress={() => pickPayment("cod")} />
      <RadioCard
        title="eSewa"
        subtitle="You'll hop to the eSewa app and come right back"
        selected={payment === "esewa"}
        onPress={() => pickPayment("esewa")}
      />
      {isGuest ? (
        <CalloutCard
          title="Earn Thrift Coins"
          description={totals.coinsEarned > 0 ? `Sign in before you buy and earn ${totals.coinsEarned} coins on this order.` : "Sign in before you buy to earn coins on your orders."}
          actionLabel="Sign in"
          onPress={onSignInToEarn}
        />
      ) : (
        <RadioCard
          title="Thrift Coins"
          subtitle={`${canAffordCoins ? "" : "Needs "}${totals.coinCost.toLocaleString()} coins · You have ${coinBalance.toLocaleString()}`}
          selected={payment === "thriftcoin"}
          disabled={!canAffordCoins}
          onPress={() => pickPayment("thriftcoin")}
          trailing={canAffordCoins ? null : <Typography variation="caption" style={styles.notEnough}>Not enough</Typography>}
        >
          {payment === "thriftcoin" ? (
            <Typography variation="caption" style={styles.coinNote}>
              Coins are deducted when you place the order. Offer codes don&apos;t apply.
            </Typography>
          ) : null}
        </RadioCard>
      )}
      {formState.errors.payment?.message ? <Typography variation="caption" style={styles.error}>{formState.errors.payment.message}</Typography> : null}

      {!isGuest && (payment === "cod" || payment === "esewa") && totals.coinsEarned > 0 ? (
        <CoinNote text={`You'll earn ${totals.coinsEarned} coins with ${earnMethod} once it's delivered`} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 10 },
  section: { color: colors.inkFaint, paddingHorizontal: 6, marginTop: spacing.xs },
  sectionGap: { marginTop: spacing.md },
  fee: { alignItems: "flex-end" },
  struck: { color: colors.inkFaint, textDecorationLine: "line-through" },
  price: { fontFamily: fonts.extrabold, color: colors.ink },
  free: { fontFamily: fonts.extrabold, color: colors.success },
  hint: { color: colors.inkSoft, paddingHorizontal: 6 },
  error: { color: colors.error, paddingHorizontal: 6 },
  notEnough: { fontFamily: fonts.bold, color: colors.inkFaint },
  coinNote: { color: colors.caramel, marginLeft: 34 },
});
