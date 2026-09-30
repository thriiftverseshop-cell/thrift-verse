import { CheckoutDock, CheckoutFrame, ReviewSummary } from "@/components/checkout-flow";
import { useToast } from "@/contexts/ToastContext";
import { useCheckoutForm } from "@/hooks/useCheckoutForm";
import { useCheckoutSubmit } from "@/hooks/useCheckoutSubmit";
import { useCheckoutTotals } from "@/hooks/useCheckoutTotals";
import { payButtonLabel } from "@/lib/checkout-totals";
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
  const { totals } = useCheckoutTotals({
    unitPrice: product?.price ?? 0,
    quantity,
    shipping,
    payment,
    appliedOffer: checkout.appliedOffer,
  });
  const submit = useCheckoutSubmit(product, quantity, payment, totals);

  if (!product) return null;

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
          meta: [`Qty ${quantity}`, size ? `Size ${size}` : null, product.condition].filter(Boolean).join(" · "),
          unitPrice: product.price,
          quantity,
        }}
        offer={{
          applied: submit.appliedOffer,
          input: submit.offerInput,
          onInputChange: submit.setOfferInput,
          onApply: submit.applyOffer,
          onRemove: submit.removeOffer,
          loading: submit.offerLoading,
          error: submit.offerError,
        }}
        onEditShipping={() => router.dismissTo("/checkout" as never)}
      />
    </CheckoutFrame>
  );
}
