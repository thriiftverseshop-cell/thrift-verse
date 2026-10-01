import type { LineIconName } from "@/components/_atomic/atoms";
import type { ReactNode } from "react";

export interface ListRowProps {
  icon: LineIconName;
  label: string;
  /** Right-side detail: text ("Earn coins") or a node (coin balance). */
  value?: string | ReactNode;
  /** Colour for a text value. Default "faint". */
  valueTone?: "faint" | "caramel";
  onPress: () => void;
  /** "danger" for destructive rows (Log out). */
  tone?: "default" | "danger";
  /** Default: shown, except on danger rows. */
  showChevron?: boolean;
}
