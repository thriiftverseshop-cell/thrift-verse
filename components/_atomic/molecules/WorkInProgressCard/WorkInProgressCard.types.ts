import type { LineIconName } from "@/components/_atomic/atoms";

export interface WorkInProgressCardProps {
  title: string;
  description: string;
  /** Glyph in the tan disc. Default "sliders". */
  icon?: LineIconName;
  /** Small caps label above the title. Default "In progress". */
  eyebrow?: string;
}
