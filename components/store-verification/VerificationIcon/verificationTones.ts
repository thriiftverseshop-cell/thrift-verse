import type { LineIconName } from "@/components/_atomic/atoms";
import { colors } from "@/constants/tokens";
import type { VerificationStatus } from "@/lib/types/database";

export interface VerificationTone {
  /** Large quiet fills — the Verification hero. */
  wash: string;
  /** Hairline on the wash, and the icon disc's ring. */
  line: string;
  /** Headline text on the wash. */
  text: string;
  /** The glyph, and accents drawn on the wash. */
  accent: string;
  glyph: LineIconName;
}

/** One colour story and glyph per verification status, shared by the bar and the Verification screen. */
export const VERIFICATION_TONES: Record<VerificationStatus, VerificationTone> = {
  unverified: { wash: colors.tanWash, line: colors.tanLine, text: colors.ink, accent: colors.caramel, glyph: "id-card" },
  pending: { wash: colors.warningSurface, line: colors.warningBorder, text: colors.warningText, accent: colors.warningDeep, glyph: "doc-review" },
  rejected: { wash: colors.errorSurface, line: colors.errorBorder, text: colors.errorText, accent: colors.error, glyph: "doc-alert" },
  approved: { wash: colors.successSurface, line: colors.successBorder, text: colors.successText, accent: colors.successDeep, glyph: "shield-check" },
};

export function verificationTone(status: VerificationStatus | null | undefined): VerificationTone {
  return (status && VERIFICATION_TONES[status]) || VERIFICATION_TONES.unverified;
}
