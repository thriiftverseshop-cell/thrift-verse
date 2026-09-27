import type { VerificationStatus } from "@/lib/types/database";

export interface VerificationIconProps {
  status: VerificationStatus;
  /** Disc diameter in px. Default 40. */
  size?: number;
}
