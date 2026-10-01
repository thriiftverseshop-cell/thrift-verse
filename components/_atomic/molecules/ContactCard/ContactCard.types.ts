import type { LineIconName } from "@/components/_atomic/atoms";

export interface ContactCardProps {
  /** Caps label ("Buyer"). */
  label: string;
  name: string;
  /** Phone, email…; empty strings are skipped. */
  lines: string[];
  /** Up to two quiet buttons ("Call", "Email"). */
  actions?: { label: string; icon?: LineIconName; onPress: () => void }[];
}
