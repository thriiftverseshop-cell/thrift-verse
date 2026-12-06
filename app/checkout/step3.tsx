import { CheckoutDock, CheckoutFrame, ReviewSummary } from "@/components/checkout-flow";
import { useToast } from "@/contexts/ToastContext";
import { useCheckoutForm } from "@/hooks/useCheckoutForm";
import { useCheckoutSubmit } from "@/hooks/useCheckoutSubmit";
import { useCheckoutTotals } from "@/hooks/useCheckoutTotals";
import { useAutoOfferQuote } from "@/hooks/usePlatformOffers";
import { checkoutPricing, payButtonLabel } from "@/lib/checkout-totals";
import { formatRupees } from "@/lib/format-currency";
import { getProductImageUrl } from "@/lib/storage-helpers";
import type { PaymentMethod, ShippingOption } from "@/lib/validations/checkout";
import { useRouter } from "expo-router";
import React from "react";

/**
 * Checkout step 3 — review & pay (Flow 03 D). For confidence, not data entry:
 * Edit jumps back to step 1; the button names what happens next.
 */
export default function CheckoutReviewStep() {
  const router = useRouter();
  const toast = useToast();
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
  const { totals } = useCheckoutTotals({
    unitPrice: pricing.unitPrice,
    quantity: pricing.quantity,
    shipping,
    payment,
    appliedOffer: pricing.appliedOffer,
    autoOffer: pricing.autoOffer,
  });
  const submit = useCheckoutSubmit(product, pricing.quantity, payment, totals, priceOffer);

  if (!product || (checkout.priceOfferId && !priceOffer)) return null;

  const size = product.details?.size;
  const placeOrder = form.handleSubmit(submit.placeOrder, () =>
    toast.error("Something's missing — tap Edit to check your details"),
  );

  return (
    <CheckoutFrame
      title="Review order"
      step={3}
      onBack={() => router.back()}
      dock={
        <CheckoutDock
          label={payButtonLabel(payment, formatRupees(totals.total))}
          onPress={placeOrder}
          loading={submit.submitting}
        />
      }
    >
      <ReviewSummary
        values={form.getValues()}
        totals={totals}
        item={{
          thumb: product.cover_image ? getProductImageUrl(product.cover_image) : undefined,
          title: product.title,
          meta: [`Qty ${pricing.quantity}`, size ? `Size ${size}` : null, product.condition].filter(Boolean).join(" · "),
          unitPrice: pricing.unitPrice,
          quantity: pricing.quantity,
        }}
        priceOffer={priceOffer}
        offer={{
          applied: submit.appliedOffer,
          input: submit.offerInput,
          onInputChange: submit.setOfferInput,
          onApply: submit.applyOffer,
          onRemove: submit.removeOffer,
          loading: submit.offerLoading,
          error: submit.offerError,
          notice: submit.offerNotice,
        }}
        onEditShipping={() => router.dismissTo("/checkout" as never)}
      />
    </CheckoutFrame>
  );
}
