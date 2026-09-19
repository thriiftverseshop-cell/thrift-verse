import type { LineIconName, StatusTone } from "@/components/_atomic/atoms";

export interface PayoutRowProps {
  /** Glyph in the grey disc. Default "wallet". */
  icon?: LineIconName;
  title: string;
  /** "Requested Sep 3 · eSewa". */
  meta: string;
  /** Already formatted and signed ("− Rs 2,000"). */
  amount: string;
  badge: { label: string; tone: StatusTone };
  onPress: () => void;
}
