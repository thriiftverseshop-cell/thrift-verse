import { CheckoutDock, CheckoutFrame, DeliveryPaymentForm } from "@/components/checkout-flow";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { useCheckoutForm } from "@/hooks/useCheckoutForm";
import { useCheckoutTotals } from "@/hooks/useCheckoutTotals";
import { useAutoOfferQuote } from "@/hooks/usePlatformOffers";
import { Events, track } from "@/lib/analytics/events";
import { setReturnTo } from "@/lib/auth-return";
import { checkoutPricing } from "@/lib/checkout-totals";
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
  // An accepted offer (Make an offer) prices the item; step 1 loaded it.
  const priceOffer = checkout.priceOfferId ? checkout.priceOffer : null;
  // The automatic Thriftverse offer — never with an accepted offer price.
  const autoOffer = useAutoOfferQuote(checkout.priceOfferId ? null : product, quantity, checkout.formData.buyerEmail);
  const pricing = checkoutPricing({
    listPrice: product?.price ?? 0,
    quantity,
    appliedOffer: checkout.appliedOffer,
    autoOffer,
    priceOffer,
  });
  const { totals, campaign, ratesLoaded } = useCheckoutTotals({
    unitPrice: pricing.unitPrice,
    quantity: pricing.quantity,
    shipping,
    payment,
    appliedOffer: pricing.appliedOffer,
    autoOffer: pricing.autoOffer,
  });

  if (!product || (checkout.priceOfferId && !priceOffer)) return null;

  const handleNext = async () => {
    const ok = await form.trigger(STEP_FIELDS[2]);
    if (!ok) {
      toast.error("Please choose delivery and payment");
      return;
    }
    track(Events.CHECKOUT_STEP_2);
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
