import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { Events, track } from "@/lib/analytics/events";
import { productParams } from "@/lib/analytics/params";
import { trackPurchase } from "@/lib/analytics/purchase";
import { createBuyerCodOrder, createBuyerCoinOrder, validateCheckoutOfferCode } from "@/lib/database-helpers";
import { formatRupees } from "@/lib/format-currency";
import type { CheckoutTotals } from "@/lib/checkout-totals";
import { notifySellerOfOrder } from "@/lib/notify-seller";
import { isOfferGoneError } from "@/lib/price-offer-rules";
import type { PriceOfferCheckout } from "@/lib/price-offers";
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
 * the code in state, not just on screen. A code and the automatic Thriftverse
 * offer never combine either: the bigger one counts (checkoutTotals), and a
 * code that saves less says so.
 *
 * With an accepted offer (Make an offer, `priceOffer`) every method sends its
 * id instead of a code and the server charges the offer price. If the server
 * says the deal is gone, the buyer goes back to the product page.
 */
export function useCheckoutSubmit(
  product: ProductWithStore | null,
  quantity: number,
  payment: PaymentMethod | undefined,
  totals: CheckoutTotals,
  priceOffer: PriceOfferCheckout | null = null,
) {
  const router = useRouter();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const { offerInput, appliedOffer, formData } = useAppSelector((s) => s.checkout);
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
    if (!product || !code || priceOffer) return;
    setOfferLoading(true);
    setOfferError(null);
    try {
      const result = await validateCheckoutOfferCode({
        sellerId: product.store_id,
        code,
        itemsSubtotal: totals.subtotal,
        items: [{ product_id: product.id, quantity }],
        buyerEmail: formData.buyerEmail,
      });
      if (!result.success || !result.offer) {
        track(Events.OFFER_CODE_FAILED);
        setOfferError(result.error ?? "That code isn't valid.");
        dispatch(setAppliedOffer(null));
        return;
      }
      dispatch(setAppliedOffer(result.offer));
      track(Events.OFFER_CODE_APPLIED);
    } catch {
      track(Events.OFFER_CODE_FAILED);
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
    // Step 3 done: the review form passed validation and the buyer chose to pay.
    track(Events.CHECKOUT_STEP_3);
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
          ...(priceOffer
            ? { priceOfferId: priceOffer.offerId }
            : totals.discount > 0 && appliedOffer?.code
              ? appliedOffer.source === "platform"
                ? { platformOfferCode: appliedOffer.code }
                : { offerCode: appliedOffer.code }
              : {}),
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
        ...(priceOffer ? { priceOfferId: priceOffer.offerId } : {}),
      };
      const result =
        method === "thriftcoin"
          ? await createBuyerCoinOrder(params)
          : await createBuyerCodOrder({
              ...params,
              offer: !priceOffer && totals.discount > 0 ? appliedOffer : null,
            });

      if (!result.success || !result.orderId) {
        // Coins are debited by the order RPC, so its failure is the payment's failure.
        if (method === "thriftcoin") {
          track(Events.PAYMENT_FAILED, { payment_method: "thriftcoin", error_code: result.errorCode ?? "order_rejected" });
        }
        track(Events.CHECKOUT_FAILED, {
          ...productParams(product),
          payment_method: method === "thriftcoin" ? "thriftcoin" : "cod",
          error_code: result.errorCode ?? "order_rejected",
          error_category: "server",
          value: totals.total,
          currency: "NPR",
        });
        toast.error(result.error ?? "Couldn't place your order");
        if (priceOffer && isOfferGoneError(result.errorCode)) {
          // The deal can't be bought any more; full price is their choice from the product page.
          dispatch(resetCheckout());
          router.dismissTo(`/product/${product.id}` as never);
        }
        return;
      }
      // The seller's phone push (the in-app row comes from the database, 090).
      void notifySellerOfOrder(result.orderId);
      // COD and coin orders exist once the RPC returns an id; eSewa orders are
      // tracked in payment/callback, where the server confirms the payment.
      if (method === "thriftcoin") track(Events.PAYMENT_SUCCESS, { payment_method: "thriftcoin", value: totals.total });
      void trackPurchase({
        orderId: result.orderId,
        productIds: [product.id],
        sellerId: product.store_id,
        value: totals.total,
        quantity,
        paymentMethod: method === "thriftcoin" ? "thriftcoin" : "cod",
        category: product.category,
        brand: product.brand_name,
      });
      dispatch(resetCheckout());
      // Wipe the funnel (step 3 → 2 → 1) so Back from the receipt lands on the product.
      router.dismissTo(`/product/${product.id}` as never);
      router.push(`/purchase/${result.orderId}?from=checkout` as never);
    } catch (e: any) {
      console.error("Place order failed", e);
      if (method === "thriftcoin") track(Events.PAYMENT_FAILED, { payment_method: "thriftcoin", error_code: "request_failed" });
      track(Events.CHECKOUT_FAILED, {
        ...productParams(product),
        payment_method: method === "thriftcoin" ? "thriftcoin" : "cod",
        error_code: "request_failed",
        error_category: "network_or_app",
        value: totals.total,
        currency: "NPR",
      });
      toast.error(e?.message ?? "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return {
    offerInput,
    setOfferInput: (value: string) => dispatch(setCheckoutOfferInput(value)),
    appliedOffer: !priceOffer && totals.discount > 0 ? appliedOffer : null,
    offerError,
    offerNotice:
      !priceOffer && totals.codeKeptOffer && appliedOffer
        ? `${appliedOffer.code} saves ${formatRupees(appliedOffer.discountAmount)}. Your Thriftverse offer saves ${formatRupees(totals.platformOfferDiscount)}, so we kept the offer.`
        : null,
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
