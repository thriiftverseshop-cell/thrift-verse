import { LineItemRow } from "@/components/_atomic/molecules";
import { CheckoutDock, CheckoutFrame, DetailsForm } from "@/components/checkout-flow";
import { useToast } from "@/contexts/ToastContext";
import { useCheckoutForm } from "@/hooks/useCheckoutForm";
import { formatRupees } from "@/lib/format-currency";
import { getProductImageUrl } from "@/lib/storage-helpers";
import { STEP_FIELDS } from "@/lib/validations/checkout";
import { resetCheckout, setCheckoutData, setCheckoutQuantity } from "@/store";
import { useAppDispatch } from "@/store/hooks";
import { fetchProductById } from "@/store/productsSlice";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect } from "react";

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
 */
export default function CheckoutDetailsStep() {
  const router = useRouter();
  const toast = useToast();
  const dispatch = useAppDispatch();
  const { productId, quantity: quantityParam } = useLocalSearchParams<{ productId?: string; quantity?: string }>();
  const quantity = parseInt(quantityParam ?? "1", 10) || 1;

  const { form, product: selected } = useCheckoutForm();
  const product = !productId || selected?.id === productId ? selected : null;

  useEffect(() => {
    dispatch(resetCheckout());
    dispatch(setCheckoutQuantity(quantity));
    if (productId && selected?.id !== productId) dispatch(fetchProductById(productId));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!product) return null;

  const handleNext = async () => {
    const ok = await form.trigger(STEP_FIELDS[1]);
    if (!ok) {
      toast.error("Please fix the highlighted fields");
      return;
    }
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
        meta={[`Qty ${quantity}`, handle ? `@${handle}` : null].filter(Boolean).join(" · ")}
        amount={formatRupees(product.price * quantity)}
      />
      <DetailsForm control={form.control} sellerName={product.store?.name?.split(" ")[0]} />
    </CheckoutFrame>
  );
}
