import { CheckoutDock, CheckoutFrame, DeliveryPaymentForm } from "@/components/checkout-flow";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { useCheckoutForm } from "@/hooks/useCheckoutForm";
import { useCheckoutTotals } from "@/hooks/useCheckoutTotals";
import { setReturnTo } from "@/lib/auth-return";
import { formatRupees } from "@/lib/format-currency";
import { amountToUnlockFreeDelivery } from "@/lib/free-delivery";
import { type PaymentMethod, type ShippingOption, STEP_FIELDS } from "@/lib/validations/checkout";
import { setCheckoutData } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useRouter } from "expo-router";
import React from "react";
import { FormProvider } from "react-hook-form";

/**
 * Checkout step 2 — delivery & payment (Flow 03 C). The running total appears
 * as soon as a delivery method is picked.
 */
export default function CheckoutDeliveryStep() {
  const router = useRouter();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const { isGuest } = useAuth();
  const coinBalance = useAppSelector((s) => s.profile.profile?.thriftcoin ?? 0);
  const { form, product, quantity, checkout } = useCheckoutForm();
  const shipping = form.watch("shipping") as ShippingOption | undefined;
  const payment = form.watch("payment") as PaymentMethod | undefined;
  const { totals, campaign, ratesLoaded } = useCheckoutTotals({
    unitPrice: product?.price ?? 0,
    quantity,
    shipping,
    payment,
    appliedOffer: checkout.appliedOffer,
  });

  if (!product) return null;

  const handleNext = async () => {
    const ok = await form.trigger(STEP_FIELDS[2]);
    if (!ok) {
      toast.error("Please choose delivery and payment");
      return;
    }
    const v = form.getValues();
    dispatch(setCheckoutData({ shipping: v.shipping as ShippingOption, payment: v.payment as PaymentMethod }));
    router.push("/checkout/step3");
  };

  const signInToEarn = () => {
    // Back to the product after sign-in, so they can buy and earn.
    setReturnTo(`/product/${product.id}`);
    router.push("/(auth)/signin?reason=guest" as never);
  };

  return (
    <CheckoutFrame
      title="Checkout"
      step={2}
      onBack={() => router.back()}
      dock={
        <CheckoutDock
          totalLabel="Total incl. delivery"
          total={shipping ? formatRupees(totals.total) : undefined}
          label="Review order"
          onPress={handleNext}
        />
      }
    >
      <FormProvider {...form}>
        <DeliveryPaymentForm
          totals={totals}
          campaign={campaign}
          unlockAmount={amountToUnlockFreeDelivery(campaign, totals.subtotal)}
          coinBalance={coinBalance}
          ratesLoaded={ratesLoaded}
          isGuest={isGuest}
          onSignInToEarn={signInToEarn}
        />
      </FormProvider>
    </CheckoutFrame>
  );
}
