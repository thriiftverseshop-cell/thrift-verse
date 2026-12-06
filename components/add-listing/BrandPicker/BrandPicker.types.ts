import type { BrandChoice } from "@/lib/brands";

export interface BrandPickerProps {
  /** The listing's sub-category — its brands are listed first. null = search only. */
  subcategoryId: string | null;
  value: BrandChoice;
  onChange: (choice: BrandChoice) => void;
  /** Default "Brand". */
  label?: string;
  /** Shown under the field in red — "Pick a brand, or Unbranded / Local". */
  error?: string;
  /** Shown under the field while there's no error. */
  hint?: string;
}
