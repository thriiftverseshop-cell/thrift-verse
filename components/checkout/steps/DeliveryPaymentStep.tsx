import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { useFormContext, useWatch } from "react-hook-form";
import {
  CoinsIcon,
  CreditCardIcon,
  HomeIcon,
  StoreIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { useAuth } from "@/contexts/AuthContext";
import { useFreeDeliveryCampaign } from "@/hooks/useFreeDeliveryCampaign";
import { setReturnTo } from "@/lib/auth-return";
import { getThriftcoinSettings } from "@/lib/database-helpers";
import {
  amountToUnlockFreeDelivery,
  freeDeliveryApplies,
  quoteDelivery,
} from "@/lib/free-delivery";
import {
  CheckoutForm,
  PaymentMethod,
  SHIPPING_FEES,
  ShippingOption,
  formatPrice,
} from "@/lib/validations/checkout";
import { useAppSelector } from "@/store/hooks";
import { useRouter } from "expo-router";
import { DeliveryFeeTag } from "../DeliveryFeeTag";
import { SelectionCard } from "../SelectionCard";
import { colors } from "@/constants/tokens";

const PAYMENT_OPTIONS: { value: PaymentMethod; title: string; sub: string }[] = [
  { value: "cod", title: "Cash on Delivery", sub: "Pay when your order arrives" },
  { value: "esewa", title: "eSewa", sub: "Pay via eSewa digital wallet" },
];

export function DeliveryPaymentStep() {
  const { control, setValue, formState } = useFormContext<CheckoutForm>();
  const shipping = useWatch({ control, name: "shipping" });
  const payment = useWatch({ control, name: "payment" });
  const shippingError = formState.errors.shipping?.message;
  const paymentError = formState.errors.payment?.message;

  // ── ThriftCoin payment data ──
  // ThriftCoin needs a signed-in balance, so it's hidden for guests — instead
  // they see a nudge to sign in and start earning coins.
  const { isGuest } = useAuth();
  const router = useRouter();
  const product = useAppSelector((s) => s.products.selectedProduct);
  const quantity = useAppSelector((s) => s.checkout?.quantity ?? 1);
  const balance = useAppSelector((s) => s.profile.profile?.thriftcoin ?? 0);
  const [coinsPerNpr, setCoinsPerNpr] = useState(100);
  const [rewardPercent, setRewardPercent] = useState({ cod: 0, esewa: 0 });

  useEffect(() => {
    getThriftcoinSettings().then((s) => {
      setCoinsPerNpr(s.coinsPerNpr);
      setRewardPercent({ cod: s.codRewardPercent, esewa: s.esewaRewardPercent });
    });
  }, []);

  // ── Free delivery ──
  // Platform-wide campaign, no code to enter. Resolved per METHOD rather than
  // for the current selection, so each card can be badged before the buyer has
  // chosen anything — a campaign that covers only branch pickup should be
  // visible as a reason to pick branch pickup.
  const { campaign: freeDelivery } = useFreeDeliveryCampaign();

  // Coin cost = (items + shipping) × coins_per_npr. No offer codes on coins,
  // but a waived delivery fee does make a coin order cheaper.
  const itemsSubtotal = (product?.price ?? 0) * quantity;
  const shippingFee = quoteDelivery(
    freeDelivery,
    shipping as ShippingOption | undefined,
    itemsSubtotal,
  ).payableShippingFee;
  const coinCost = Math.round((itemsSubtotal + shippingFee) * coinsPerNpr);
  const unlockAmount = amountToUnlockFreeDelivery(freeDelivery, itemsSubtotal);
  const canAffordCoins = balance >= coinCost && coinCost > 0;

  // Coins a buyer earns once this order completes (reward % by payment method,
  // applied to the order total incl. shipping) — shown to guests as a reason to
  // sign in. Defaults to the COD rate until a method is chosen.
  const earnPercent = payment === "esewa" ? rewardPercent.esewa : rewardPercent.cod;
  const earnCoins = Math.floor(((itemsSubtotal + shippingFee) * earnPercent) / 100);

  const handleSignInToEarn = () => {
    // Bring them back to the product after sign-in so they can buy and earn.
    if (product?.id) setReturnTo(`/product/${product.id}`);
    router.push("/(auth)/signin?reason=guest");
  };

  const selectShipping = (value: ShippingOption) => {
    setValue("shipping", value, { shouldValidate: true, shouldDirty: true });
  };

  const selectPayment = (value: PaymentMethod) => {
    setValue("payment", value, { shouldValidate: true, shouldDirty: true });
  };

  // If coins were selected but the order is no longer affordable (e.g. shipping
  // changed), drop the selection so the user can't submit an unpayable order.
  useEffect(() => {
    if (payment === "thriftcoin" && !canAffordCoins) {
      setValue("payment", undefined as unknown as PaymentMethod, {
        shouldValidate: false,
      });
    }
  }, [payment, canAffordCoins, setValue]);

  return (
    <View className="gap-6">
      <View className="gap-3">
        <Typography variation="h4" className="text-brand-espresso">
          How should we send it?
        </Typography>

        <SelectionCard
          selected={shipping === "home"}
          onPress={() => selectShipping("home")}
          icon={<HomeIcon width={20} height={20} color={colors.ink} />}
          title="Home Delivery"
          subtitle="Delivered to your address"
          trailing={
            <DeliveryFeeTag
              listFee={SHIPPING_FEES.home}
              isFree={freeDeliveryApplies(freeDelivery, "home", itemsSubtotal)}
            />
          }
        />
        <SelectionCard
          selected={shipping === "branch"}
          onPress={() => selectShipping("branch")}
          icon={<StoreIcon width={20} height={20} color={colors.ink} />}
          title="Branch Pickup"
          subtitle="Pick up at nearest branch"
          trailing={
            <DeliveryFeeTag
              listFee={SHIPPING_FEES.branch}
              isFree={freeDeliveryApplies(freeDelivery, "branch", itemsSubtotal)}
            />
          }
        />

        {/* Only worth showing while the waiver is still out of reach — once the
            basket qualifies, the FREE badges above already say so. */}
        {unlockAmount > 0 && (
          <Typography variation="caption" className="text-ui-secondary px-1">
            Add {formatPrice(unlockAmount)} more to get free delivery.
          </Typography>
        )}

        {shippingError && (
          <Typography variation="caption" className="text-red-500 px-1">
            {shippingError}
          </Typography>
        )}
      </View>

      <View className="gap-3">
        <Typography variation="h4" className="text-brand-espresso">
          Payment Method
        </Typography>

        {PAYMENT_OPTIONS.map((opt) => (
          <SelectionCard
            key={opt.value}
            selected={payment === opt.value}
            onPress={() => selectPayment(opt.value)}
            icon={<CreditCardIcon width={20} height={20} color={colors.ink} />}
            title={opt.title}
            subtitle={opt.sub}
          />
        ))}

        {/* Pay with ThriftCoin — signed-in users only. Guests instead get a
            nudge to sign in and start earning coins. */}
        {isGuest ? (
          <View className="rounded-2xl p-4 border border-brand-tan/40 bg-brand-tan/5 gap-3">
            <View className="flex-row items-center gap-2">
              <CoinsIcon width={20} height={20} color={colors.amber} />
              <Typography
                variation="label"
                className="text-brand-espresso font-sans-semibold"
              >
                Earn Thrift Coin on this order
              </Typography>
            </View>
            <Typography variation="body-sm" className="text-ui-secondary">
              {earnCoins > 0
                ? `Sign in before you buy and you'll earn ${earnCoins.toLocaleString()} Thrift Coin on this order — then spend coins for discounts on your next purchases.`
                : "Sign in before you buy to earn Thrift Coin on your orders — then spend coins for discounts on future purchases."}
            </Typography>
            <Button
              label="Sign in to earn coins"
              variant="primary"
              size="compact"
              onPress={handleSignInToEarn}
            />
          </View>
        ) : (
          <SelectionCard
            selected={payment === "thriftcoin"}
            disabled={!canAffordCoins}
            onPress={() => selectPayment("thriftcoin")}
            icon={<CoinsIcon width={20} height={20} color={colors.ink} />}
            title="Pay with Thrift Coin"
            subtitle={
              canAffordCoins
                ? `${coinCost.toLocaleString()} coins · Balance ${balance.toLocaleString()}`
                : `Not enough Thrift Coin · ${coinCost.toLocaleString()} needed, balance ${balance.toLocaleString()}`
            }
          />
        )}

        {paymentError && (
          <Typography variation="caption" className="text-red-500 px-1">
            {paymentError}
          </Typography>
        )}

        {payment === "thriftcoin" && (
          <View className="bg-brand-beige/40 rounded-2xl p-3 border border-brand-beige">
            <Typography variation="caption" className="text-brand-espresso">
              {coinCost.toLocaleString()} Thrift coin will be deducted when you
              place the order. Offer codes don&apos;t apply to coin payments.
            </Typography>
          </View>
        )}

        {(payment === "esewa" || payment === "fonepay") && (
          <View className="bg-amber-50 rounded-2xl p-3 border border-amber-200">
            <Typography variation="caption" className="text-amber-800">
              You&apos;ll be redirected to the{" "}
              {payment === "esewa" ? "eSewa" : "FonePay"} payment page to
              complete your purchase.
            </Typography>
          </View>
        )}
      </View>
    </View>
  );
}
