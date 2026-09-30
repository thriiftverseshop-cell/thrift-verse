import type { StatusTone } from "@/components/_atomic/atoms";
import type { ProfileOfferCodeObject, VerificationStatus } from "@/lib/types/database";

const VERIFICATION: Record<VerificationStatus, { label: string; tone: StatusTone }> = {
  unverified: { label: "Not verified", tone: "neutral" },
  pending: { label: "Under review", tone: "warning" },
  approved: { label: "Verified", tone: "success" },
  rejected: { label: "Action needed", tone: "error" },
};

/** The badge on the Store verification row; an unknown status reads as "Not verified". */
export function verificationBadge(status: VerificationStatus | null | undefined): { label: string; tone: StatusTone } {
  return (status && VERIFICATION[status]) || VERIFICATION.unverified;
}

/** Why an OAuth account has no password to change: "Via Google", "Via Apple", "Via provider". */
export function providerNote(provider: string | null | undefined): string {
  if (provider === "google") return "Via Google";
  if (provider === "apple") return "Via Apple";
  return "Via provider";
}

/** The invite code, built the same way as on the Referral screen: first six of the handle + "24". */
export function referralCodeFor(username: string | null | undefined): string {
  return `${(username || "THRIFT").toUpperCase().slice(0, 6)}24`;
}

/** The Offer code row: the live code (null when none) and the line under the label. */
export function offerCodeSummary(offer: Pick<ProfileOfferCodeObject, "code" | "discountPercent"> | null | undefined): {
  code: string | null;
  note: string;
} {
  if (!offer?.code) return { code: null, note: "Tap to create an offer code" };
  return { code: offer.code, note: `${offer.discountPercent}% off is live` };
}
