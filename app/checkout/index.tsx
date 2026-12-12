import { LineItemRow } from "@/components/_atomic/molecules";
import { CheckoutDock, CheckoutFrame, DetailsForm } from "@/components/checkout-flow";
import { useToast } from "@/contexts/ToastContext";
import { useCheckoutForm } from "@/hooks/useCheckoutForm";
import { useAutoOfferQuote } from "@/hooks/usePlatformOffers";
import { Events, track } from "@/lib/analytics/events";
import { productParams } from "@/lib/analytics/params";
import { checkoutPricing, offerPriceLine } from "@/lib/checkout-totals";
import { formatRupees } from "@/lib/format-currency";
import { offerErrorMessage } from "@/lib/price-offer-rules";
import { fetchOfferCheckout } from "@/lib/price-offers";
import { getProductImageUrl } from "@/lib/storage-helpers";
import { STEP_FIELDS } from "@/lib/validations/checkout";
import {
  resetCheckout,
  setCheckoutData,
  setCheckoutPriceOffer,
  setCheckoutPriceOfferId,
  setCheckoutQuantity,
} from "@/store";
import { useAppDispatch } from "@/store/hooks";
import { fetchProductById } from "@/store/productsSlice";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useRef } from "react";

/**
 * Checkout step 1 — your details (Flow 03 B). This IS `/checkout`, and each
 * entry starts a fresh session: clear the slice, seed the quantity. The
 * purchase stays pinned on top; Continue validates this step only.
 *
 * The listing comes from the shared `products.selectedProduct`, which can
 * still hold one viewed earlier when checkout opens without its product page
 * (a stored returnTo, a deep link) — so it's loaded for `productId` if it
 * doesn't match, and nothing renders until it does. Later steps then read
 * the right one.
 *
 * `priceOfferId` (Make an offer) buys at an accepted offer's price: the
 * server confirms the deal and its price first, quantity is 1, and nothing
 * renders until it has. A deal that can't be used sends the buyer back to
 * the product page with the reason — buying at full price is their call.
 */
export default function CheckoutDetailsStep() {
  const router = useRouter();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const {
    productId,
    quantity: quantityParam,
    priceOfferId,
  } = useLocalSearchParams<{ productId?: string; quantity?: string; priceOfferId?: string }>();
  const quantity = priceOfferId ? 1 : parseInt(quantityParam ?? "1", 10) || 1;

  const { form, product: selected, checkout } = useCheckoutForm();
  const product = !productId || selected?.id === productId ? selected : null;
  // The slice can still hold a deal from an earlier checkout until the reset lands.
  const priceOffer = priceOfferId && checkout.priceOffer?.offerId === priceOfferId ? checkout.priceOffer : null;
  // The automatic Thriftverse offer — never with an accepted offer price.
  const autoOffer = useAutoOfferQuote(priceOfferId ? null : product, quantity, checkout.formData.buyerEmail);

  useEffect(() => {
    dispatch(resetCheckout());
    dispatch(setCheckoutQuantity(quantity));
    if (priceOfferId) dispatch(setCheckoutPriceOfferId(priceOfferId));
    if (productId && selected?.id !== productId) dispatch(fetchProductById(productId));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Once the listing is here, so the cart value is known. The app has no
  // cart: checkout is one listing, `quantity` pieces of it.
  const startedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!product || startedFor.current === product.id) return;
    startedFor.current = product.id;
    track(Events.CHECKOUT_STARTED, {
      ...productParams(product),
      item_count: quantity,
      quantity,
      value: product.price * quantity,
      currency: "NPR",
      source: priceOfferId ? "accepted_offer" : "buy_now",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id]);

  useEffect(() => {
    if (!priceOfferId) return;
    let active = true;
    const leave = (error: unknown) => {
      if (!active) return;
      toast.error(offerErrorMessage(error));
      dispatch(resetCheckout());
      if (productId) router.dismissTo(`/product/${productId}` as never);
      else router.back();
    };
    if (!productId) {
      leave("OFFER_WRONG_PRODUCT");
      return;
    }
    fetchOfferCheckout(priceOfferId, productId).then(
      (deal) => {
        if (!active) return;
        dispatch(setCheckoutPriceOffer(deal));
        // The server confirmed the accepted offer can still be bought.
        track(Events.OFFER_CHECKOUT);
      },
      leave,
    );
    return () => {
      active = false;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!product || (priceOfferId && !priceOffer)) return null;

  const pricing = checkoutPricing({ listPrice: product.price, quantity, appliedOffer: null, autoOffer, priceOffer });
  const itemsTotal = pricing.unitPrice * pricing.quantity;
  const sale = pricing.autoOffer && pricing.autoOffer.itemsSubtotal === itemsTotal ? pricing.autoOffer : null;

  const handleNext = async () => {
    const ok = await form.trigger(STEP_FIELDS[1]);
    if (!ok) {
      toast.error("Please fix the highlighted fields");
      return;
    }
    track(Events.CHECKOUT_STEP_1);
    const v = form.getValues();
    dispatch(
      setCheckoutData({
        buyerName: v.buyerName,
        buyerEmail: v.buyerEmail,
        buyerPhone: v.buyerPhone,
        street: v.street,
        city: v.city,
        district: v.district,
        buyerNotes: v.buyerNotes ?? "",
        acceptedTerms: v.acceptedTerms,
      }),
    );
    router.push("/checkout/step2");
  };

  const handle = product.store?.store_username;

  return (
    <CheckoutFrame
      title="Checkout"
      step={1}
      onBack={() => router.back()}
      dock={<CheckoutDock label="Continue to payment" onPress={handleNext} />}
    >
      <LineItemRow
        variant="summary"
        thumb={product.cover_image ? getProductImageUrl(product.cover_image) : undefined}
        title={product.title}
        meta={[
          `Qty ${pricing.quantity}`,
          priceOffer ? offerPriceLine(priceOffer.unitPrice, priceOffer.listPrice) : null,
          sale ? `Thriftverse offer · ${sale.badge} (list ${formatRupees(itemsTotal)})` : null,
          handle ? `@${handle}` : null,
        ].filter(Boolean).join(" · ")}
        amount={formatRupees(itemsTotal - (sale?.totalDiscount ?? 0))}
      />
      <DetailsForm control={form.control} sellerName={product.store?.name?.split(" ")[0]} />
    </CheckoutFrame>
  );
}
