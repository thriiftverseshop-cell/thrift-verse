import type { ProductVerificationStatus } from "@/lib/types/database";

export interface OwnerListingPanelProps {
  verificationStatus: ProductVerificationStatus;
  rejectedReason: string | null;
  storeUsername?: string;
  /** People who saved this listing. */
  saveCount: number;
  /** The "Update Product" button on a rejected listing. */
  onEdit: () => void;
}
