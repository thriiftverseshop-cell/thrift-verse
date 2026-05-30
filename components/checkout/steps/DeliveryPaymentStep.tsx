import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { useFormContext, useWatch } from "react-hook-form";
import {
  CreditCardIcon,
  HomeIcon,
  SparklesIcon,
  StoreIcon,
} from "@/components/icons";
import { Typography } from "@/components/ui/Typography";
import { getThriftcoinSettings } from "@/lib/database-helpers";
import {
  CheckoutForm,
  PaymentMethod,
  SHIPPING_FEES,
  ShippingOption,
  formatPrice,
} from "@/lib/validations/checkout";
import { useAppSelector } from "@/store/hooks";
import { SelectionCard } from "../SelectionCard";

const PAYMENT_OPTIONS: { value: PaymentMethod; title: string; sub: string }[] = [
  { value: "cod", title: "Cash on Delivery", sub: "Pay when your order arrives" },
  // TODO: Temporarily disabled — re-enable eSewa & FonePay after integration work.
  // { value: "esewa", title: "eSewa", sub: "Pay via eSewa digital wallet" },
  // { value: "fonepay", title: "FonePay", sub: "Pay via FonePay" },
];

export function DeliveryPaymentStep() {
  const { control, setValue, formState } = useFormContext<CheckoutForm>();
  const shipping = useWatch({ control, name: "shipping" });
  const payment = useWatch({ control, name: "payment" });
  const shippingError = formState.errors.shipping?.message;
  const paymentError = formState.errors.payment?.message;

  // ── ThriftCoin payment data ──
  const product = useAppSelector((s) => s.products.selectedProduct);
  const quantity = useAppSelector((s) => s.checkout?.quantity ?? 1);
  const balance = useAppSelector((s) => s.profile.profile?.thriftcoin ?? 0);
  const [coinsPerNpr, setCoinsPerNpr] = useState(100);

  useEffect(() => {
    getThriftcoinSettings().then((s) => setCoinsPerNpr(s.coinsPerNpr));
  }, []);

  // Coin cost = (items + shipping) × coins_per_npr. No offer codes on coins.
  const itemsSubtotal = (product?.price ?? 0) * quantity;
  const shippingFee = shipping ? SHIPPING_FEES[shipping as ShippingOption] : 0;
  const coinCost = Math.round((itemsSubtotal + shippingFee) * coinsPerNpr);
  const canAffordCoins = balance >= coinCost && coinCost > 0;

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
          icon={<HomeIcon width={20} height={20} color="#3B3030" />}
          title="Home Delivery"
          subtitle="Delivered to your address"
          trailingText={`+${formatPrice(SHIPPING_FEES.home)}`}
        />
        <SelectionCard
          selected={shipping === "branch"}
          onPress={() => selectShipping("branch")}
          icon={<StoreIcon width={20} height={20} color="#3B3030" />}
          title="Branch Pickup"
          subtitle="Pick up at nearest branch"
          trailingText={`+${formatPrice(SHIPPING_FEES.branch)}`}
        />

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
            icon={<CreditCardIcon width={20} height={20} color="#3B3030" />}
            title={opt.title}
            subtitle={opt.sub}
          />
        ))}

        {/* Pay with ThriftCoin */}
        <SelectionCard
          selected={payment === "thriftcoin"}
          disabled={!canAffordCoins}
          onPress={() => selectPayment("thriftcoin")}
          icon={<SparklesIcon width={20} height={20} color="#3B3030" />}
          title="Pay with ThriftCoin"
          subtitle={
            canAffordCoins
              ? `${coinCost.toLocaleString()} coins · Balance ${balance.toLocaleString()}`
              : `Not enough ThriftCoin · ${coinCost.toLocaleString()} needed, balance ${balance.toLocaleString()}`
          }
        />

        {paymentError && (
          <Typography variation="caption" className="text-red-500 px-1">
            {paymentError}
          </Typography>
        )}

        {payment === "thriftcoin" && (
          <View className="bg-brand-beige/40 rounded-2xl p-3 border border-brand-beige">
            <Typography variation="caption" className="text-brand-espresso">
              {coinCost.toLocaleString()} ThriftCoin will be deducted when you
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
