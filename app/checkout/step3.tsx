import {
  CheckoutFooter,
  ProductSummaryCard,
  ReviewStep,
} from "@/components/checkout";
import { ScreenLayout } from "@/components/layouts";
import { Stepper } from "@/components/ui/Stepper/Stepper";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { useCheckoutForm } from "@/hooks/useCheckoutForm";
import { useFreeDeliveryCampaign } from "@/hooks/useFreeDeliveryCampaign";
import { quoteDelivery } from "@/lib/free-delivery";
import {
  createBuyerCodOrder,
  createBuyerCoinOrder,
  getThriftcoinSettings,
  validateCheckoutOfferCode,
} from "@/lib/database-helpers";
import {
  CheckoutForm,
  PaymentMethod,
  SHIPPING_FEES,
  ShippingOption,
} from "@/lib/validations/checkout";
import { cleanNepaliPhone } from "@/lib/validations/create-order";
import {
  resetCheckout,
  setAppliedOffer,
  setCheckoutOfferInput,
} from "@/store";
import { useAppDispatch } from "@/store/hooks";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { FormProvider } from "react-hook-form";
import { ScrollView, View } from "react-native";
import { colors } from "@/constants/tokens";

export default function CheckoutStep3() {
  const router = useRouter();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const { form, product, quantity, checkout } = useCheckoutForm();
  const { campaign: freeDeliveryCampaign } = useFreeDeliveryCampaign();

  const [submitting, setSubmitting] = useState(false);
  const [offerError, setOfferError] = useState<string | null>(null);
  const [offerLoading, setOfferLoading] = useState(false);
  const [coinsPerNpr, setCoinsPerNpr] = useState(100);

  useEffect(() => {
    getThriftcoinSettings().then((s) => setCoinsPerNpr(s.coinsPerNpr));
  }, []);

  const shipping = form.watch("shipping") as ShippingOption | undefined;
  const payment = form.watch("payment") as PaymentMethod | undefined;

  if (!product) return null;

  const payingWithCoins = payment === "thriftcoin";

  const unitPrice = product.price;
  const subtotal = unitPrice * quantity;
  const appliedOffer = checkout.appliedOffer;
  // Offer codes never apply to coin payments.
  const discount =
    !payingWithCoins &&
    appliedOffer &&
    appliedOffer.itemsSubtotal === subtotal
      ? appliedOffer.discountAmount
      : 0;
  // Free delivery is a platform-funded waiver with no code — it stacks with an
  // offer code (that one discounts the items, this one the shipping). Shown
  // here as a preview; create_buyer_cod_order re-resolves it under a row lock,
  // so a campaign that hits its cap before this submit lands is caught there.
  const delivery = quoteDelivery(freeDeliveryCampaign, shipping, subtotal);
  const total = subtotal - discount + delivery.payableShippingFee;
  // Coins that will be deducted if paying with ThriftCoin (no offer discount
  // applies, but a covered delivery does lower the coin cost).
  const coinCost = Math.round(total * coinsPerNpr);

  // Clear any applied offer the moment ThriftCoin is chosen — coins can't be
  // combined with offers, and the total must reflect the undiscounted price.
  useEffect(() => {
    if (payingWithCoins && appliedOffer) {
      dispatch(setAppliedOffer(null));
      dispatch(setCheckoutOfferInput(""));
    }
  }, [payingWithCoins, appliedOffer, dispatch]);

  const handleApplyOffer = async () => {
    const code = checkout.offerInput.trim();
    if (!code) return;
    setOfferLoading(true);
    setOfferError(null);
    try {
      const result = await validateCheckoutOfferCode({
        sellerId: product.store_id,
        code,
        itemsSubtotal: subtotal,
      });
      if (!result.success || !result.offer) {
        setOfferError(result.error ?? "Invalid offer code.");
        dispatch(setAppliedOffer(null));
        return;
      }
      dispatch(setAppliedOffer(result.offer));
      setOfferError(null);
    } finally {
      setOfferLoading(false);
    }
  };

  const handleRemoveOffer = () => {
    dispatch(setAppliedOffer(null));
    dispatch(setCheckoutOfferInput(""));
    setOfferError(null);
  };

  const onSubmit = async (data: CheckoutForm) => {
    if (!product) return;
    const finalShipping = data.shipping as ShippingOption;
    const finalPayment = (data.payment as PaymentMethod) ?? "cod";

    // ThriftCoin deducts from a signed-in balance — guests can't use it (and the
    // option is hidden for them, so this is just a defensive guard).
    if (finalPayment === "thriftcoin" && !user) return;

    // eSewa: open the in-app WebView modal (app/checkout/esewa-payment.tsx),
    // which loads the web's server-signed /api/esewa/initiate endpoint and goes
    // straight to eSewa's gateway. All checkout data is collected natively here
    // and passed through, so the user never re-enters anything — the only
    // non-native screen is eSewa's own login/MPIN page. Signing, verification,
    // and order creation stay server-side. WebView runs in Expo Go — no native
    // build needed.
    if (finalPayment === "esewa") {
      router.push({
        pathname: "/checkout/esewa-payment",
        params: {
          productId: product.id,
          quantity: String(quantity),
          shippingOption: finalShipping,
          buyerName: data.buyerName,
          buyerEmail: data.buyerEmail,
          buyerPhone: cleanNepaliPhone(data.buyerPhone),
          street: data.street,
          city: data.city,
          district: data.district,
          ...(data.buyerNotes ? { buyerNotes: data.buyerNotes } : {}),
          // Both seller and admin codes ride the eSewa flow now — the web
          // book endpoint re-resolves the code (seller-first, then admin) and
          // snapshots it server-side.
          ...(discount > 0 && appliedOffer?.code
            ? { offerCode: appliedOffer.code }
            : {}),
        },
      });
      return;
    }

    setSubmitting(true);
    try {
      const baseParams = {
        productId: product.id,
        sellerId: product.store_id,
        productName: product.title,
        productPrice: product.price,
        quantity,
        buyerName: data.buyerName,
        buyerEmail: data.buyerEmail,
        buyerPhone: cleanNepaliPhone(data.buyerPhone),
        street: data.street,
        city: data.city,
        district: data.district,
        shippingOption: finalShipping,
        // Always the FULL list fee: the campaign is code-less and platform
        // funded, so the server decides whether to waive it (and books the
        // subsidy). Sending the waived fee here would hide the discount from
        // the order record and let a tampered client claim free delivery.
        shippingFee: SHIPPING_FEES[finalShipping],
        buyerNotes: data.buyerNotes ?? "",
      };

      // Coins deduct atomically server-side; offers never apply to coin orders.
      const result =
        finalPayment === "thriftcoin"
          ? await createBuyerCoinOrder(baseParams)
          : await createBuyerCodOrder({
              ...baseParams,
              offer: discount > 0 ? appliedOffer : null,
            });

      if (!result.success || !result.orderId) {
        toast.error(result.error ?? "Failed to place order");
        return;
      }

      toast.success(
        finalPayment === "thriftcoin"
          ? "Order placed with Thrift Coin!"
          : "Order placed successfully!",
      );
      dispatch(resetCheckout());
      // Order is done — wipe the checkout funnel (step3 → step2 → Details)
      // from history so Back can't re-enter it. dismissTo pops back to the
      // product screen we came from; then show the receipt on top, so Back
      // from the receipt lands on the product, never the checkout steps.
      router.dismissTo(`/product/${product.id}` as any);
      // Both guests and signed-in buyers see the same receipt. Guests can't read
      // the order via RLS, so the receipt screen falls back to the public
      // get_order_receipt RPC (see useOrderDetail). from=checkout switches the
      // receipt into celebration mode (Back to Home, no Cancel Order).
      router.push(`/purchase/${result.orderId}?from=checkout` as any);
    } catch (e: any) {
      console.error("🛑 Place order threw", {
        message: e?.message,
        code: e?.code,
        details: e?.details,
        hint: e?.hint,
      });
      toast.error(e?.message ?? "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <ScreenLayout
        title="Checkout"
        contentBackgroundColor={colors.canvasSunk}
        paddingHorizontal={0}
        scrollable={false}
      >
        <FormProvider {...form}>
          <ScrollView
            className="flex-1"
            contentContainerStyle={{ paddingBottom: 180 }}
            keyboardShouldPersistTaps="handled"
          >
            <Stepper title="Review" currentStep={3} totalSteps={3} />
            <View className="px-4 pt-2 gap-4">
              <ProductSummaryCard
                coverImage={product.cover_image}
                title={product.title}
                quantity={quantity}
                unitPrice={unitPrice}
              />
              <ReviewStep
                unitPrice={unitPrice}
                quantity={quantity}
                shippingFee={delivery.payableShippingFee}
                deliveryDiscount={delivery.deliveryDiscountAmount}
                total={total}
                allowOffer={!payingWithCoins}
                coinCost={payingWithCoins ? coinCost : 0}
                offerInput={checkout.offerInput}
                onOfferInputChange={(v) =>
                  dispatch(setCheckoutOfferInput(v))
                }
                appliedOffer={discount > 0 ? appliedOffer : null}
                offerError={offerError}
                offerLoading={offerLoading}
                onApplyOffer={handleApplyOffer}
                onRemoveOffer={handleRemoveOffer}
              />
            </View>
          </ScrollView>
        </FormProvider>
      </ScreenLayout>

      <CheckoutFooter
        step={3}
        isLastStep
        showTotal
        total={total}
        payment={payment}
        submitting={submitting}
        onBack={() => router.back()}
        onNext={() => {}}
        onSubmit={form.handleSubmit(onSubmit)}
      />
    </View>
  );
}
