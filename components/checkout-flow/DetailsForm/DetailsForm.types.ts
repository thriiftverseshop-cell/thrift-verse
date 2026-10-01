import type { CheckoutForm } from "@/lib/validations/checkout";
import type { Control } from "react-hook-form";

export interface DetailsFormProps {
  control: Control<CheckoutForm>;
  /** Seller's first name for the note placeholder ("Anything Rima should know?"). */
  sellerName?: string;
}
