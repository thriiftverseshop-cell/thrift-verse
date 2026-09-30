import type { VerificationStatus } from "@/lib/types/database";

export interface VerificationHeroProps {
  status: VerificationStatus;
  isStore: boolean;
  submittedAt: string | null;
  verifiedAt: string | null;
  /** The reviewer's note on a rejected request. */
  rejectionReason: string | null;
}
