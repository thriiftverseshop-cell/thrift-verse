import type { AppliedCheckoutOffer } from "@/lib/database-helpers";
import type { PriceOfferCheckout } from "@/lib/price-offers";
import { createSlice, PayloadAction } from "@reduxjs/toolkit";

/**
 * Shared state for the multi-screen checkout flow (checkout/step1..3).
 * Mirrors the signup slice pattern: each step screen reads what it needs and
 * dispatches its slice of data before navigating to the next screen.
 */
export interface CheckoutFormData {
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  street: string;
  city: string;
  district: string;
  // "" = not yet chosen (kept as a plain string so the slice stays serializable)
  shipping: "" | "home" | "branch";
  payment: "" | "cod" | "esewa" | "fonepay" | "thriftcoin";
  buyerNotes: string;
  // Buyer's acceptance of the Terms & Conditions / Privacy Policy, collected on
  // the Details step and persisted so the final Review-step submit still passes.
  acceptedTerms: boolean;
}

interface CheckoutState {
  formData: CheckoutFormData;
  quantity: number;
  offerInput: string;
  appliedOffer: AppliedCheckoutOffer | null;
  /**
   * Make an offer: the accepted offer being bought (from the URL on step 1).
   * When set the item is charged at `priceOffer.unitPrice`, quantity is 1 and
   * discount codes are off. `priceOffer` is null until the server confirms it.
   */
  priceOfferId: string | null;
  priceOffer: PriceOfferCheckout | null;
}

const initialFormData: CheckoutFormData = {
  buyerName: "",
  buyerEmail: "",
  buyerPhone: "",
  street: "",
  city: "",
  district: "",
  shipping: "",
  payment: "",
  buyerNotes: "",
  acceptedTerms: false,
};

const initialState: CheckoutState = {
  formData: initialFormData,
  quantity: 1,
  offerInput: "",
  appliedOffer: null,
  priceOfferId: null,
  priceOffer: null,
};

const checkoutSlice = createSlice({
  name: "checkout",
  initialState,
  reducers: {
    setCheckoutData: (
      state,
      action: PayloadAction<Partial<CheckoutFormData>>,
    ) => {
      state.formData = { ...state.formData, ...action.payload };
    },
    setCheckoutQuantity: (state, action: PayloadAction<number>) => {
      state.quantity = action.payload;
    },
    setCheckoutOfferInput: (state, action: PayloadAction<string>) => {
      state.offerInput = action.payload;
    },
    setAppliedOffer: (
      state,
      action: PayloadAction<AppliedCheckoutOffer | null>,
    ) => {
      state.appliedOffer = action.payload;
    },
    setCheckoutPriceOfferId: (state, action: PayloadAction<string | null>) => {
      state.priceOfferId = action.payload;
      state.priceOffer = null;
    },
    setCheckoutPriceOffer: (
      state,
      action: PayloadAction<PriceOfferCheckout | null>,
    ) => {
      state.priceOffer = action.payload;
    },
    resetCheckout: () => initialState,
  },
});

export const {
  setCheckoutData,
  setCheckoutQuantity,
  setCheckoutOfferInput,
  setAppliedOffer,
  setCheckoutPriceOfferId,
  setCheckoutPriceOffer,
  resetCheckout,
} = checkoutSlice.actions;
export default checkoutSlice.reducer;
