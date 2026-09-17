import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { createBuyerCodOrder, createBuyerCoinOrder, validateCheckoutOfferCode } from "@/lib/database-helpers";
import type { CheckoutTotals } from "@/lib/checkout-totals";
import { type CheckoutForm, type PaymentMethod, SHIPPING_FEES, type ShippingOption } from "@/lib/validations/checkout";
import { cleanNepaliPhone } from "@/lib/validations/create-order";
import { resetCheckout, setAppliedOffer, setCheckoutOfferInput } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import type { ProductWithStore } from "@/lib/types/database";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";

/**
 * Checkout step 3 behaviour (Flow 03 D): the offer code, and placing the order.
 * COD and Thrift Coins create the order here; eSewa hands off to the app-to-app
 * payment screen. Offer codes and coins never combine — picking coins clears
 * the code in state, not just on screen.
 */
export function useCheckoutSubmit(product: ProductWithStore | null, quantity: number, payment: PaymentMethod | undefined, totals: CheckoutTotals) {
  const router = useRouter();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const { offerInput, appliedOffer } = useAppSelector((s) => s.checkout);
  const [submitting, setSubmitting] = useState(false);
  const [offerError, setOfferError] = useState<string | null>(null);
  const [offerLoading, setOfferLoading] = useState(false);

  useEffect(() => {
    if (payment === "thriftcoin" && appliedOffer) {
      dispatch(setAppliedOffer(null));
      dispatch(setCheckoutOfferInput(""));
    }
  }, [payment, appliedOffer, dispatch]);

  const applyOffer = async () => {
    const code = offerInput.trim();
    if (!product || !code) return;
    setOfferLoading(true);
    setOfferError(null);
    try {
      const result = await validateCheckoutOfferCode({ sellerId: product.store_id, code, itemsSubtotal: totals.subtotal });
      if (!result.success || !result.offer) {
        setOfferError(result.error ?? "That code isn't valid.");
        dispatch(setAppliedOffer(null));
        return;
      }
      dispatch(setAppliedOffer(result.offer));
    } catch {
      setOfferError("Couldn't check that code. Try again.");
    } finally {
      setOfferLoading(false);
    }
  };

  const placeOrder = async (data: CheckoutForm) => {
    if (!product) return;
    const shipping = data.shipping as ShippingOption;
    const method = (data.payment as PaymentMethod) ?? "cod";
    if (method === "thriftcoin" && !user) return;
    const buyer = {
      quantity,
      buyerName: data.buyerName,
      buyerEmail: data.buyerEmail,
      buyerPhone: cleanNepaliPhone(data.buyerPhone),
      street: data.street,
      city: data.city,
      district: data.district,
    };

    // eSewa is an app-to-app deeplink: the hand-off screen books the payment
    // server-side and opens the eSewa app; payment/callback creates the order.
    if (method === "esewa") {
      router.push({
        pathname: "/checkout/esewa-payment",
        params: {
          ...buyer,
          productId: product.id,
          quantity: String(quantity),
          shippingOption: shipping,
          amount: String(totals.total),
          ...(data.buyerNotes ? { buyerNotes: data.buyerNotes } : {}),
          ...(totals.discount > 0 && appliedOffer?.code ? { offerCode: appliedOffer.code } : {}),
        },
      });
      return;
    }

    setSubmitting(true);
    try {
      const params = {
        ...buyer,
        productId: product.id,
        sellerId: product.store_id,
        productName: product.title,
        productPrice: product.price,
        shippingOption: shipping,
        // Always the full list fee — the server decides whether a campaign waives it.
        shippingFee: SHIPPING_FEES[shipping],
        buyerNotes: data.buyerNotes ?? "",
      };
      const result =
        method === "thriftcoin"
          ? await createBuyerCoinOrder(params)
          : await createBuyerCodOrder({ ...params, offer: totals.discount > 0 ? appliedOffer : null });

      if (!result.success || !result.orderId) {
        toast.error(result.error ?? "Couldn't place your order");
        return;
      }
      dispatch(resetCheckout());
      // Wipe the funnel (step 3 → 2 → 1) so Back from the receipt lands on the product.
      router.dismissTo(`/product/${product.id}` as never);
      router.push(`/purchase/${result.orderId}?from=checkout` as never);
    } catch (e: any) {
      console.error("Place order failed", e);
      toast.error(e?.message ?? "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return {
    offerInput,
    setOfferInput: (value: string) => dispatch(setCheckoutOfferInput(value)),
    appliedOffer: totals.discount > 0 ? appliedOffer : null,
    offerError,
    offerLoading,
    applyOffer,
    removeOffer: () => {
      dispatch(setAppliedOffer(null));
      dispatch(setCheckoutOfferInput(""));
      setOfferError(null);
    },
    submitting,
    placeOrder,
  };
}
