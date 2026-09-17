import type { LineIconName } from "@/components/_atomic/atoms";

export interface IconNoteProps {
  icon: LineIconName;
  /** Sentence pieces; `{ bold }` pieces render in ink bold. */
  parts: (string | { bold: string })[];
  /** "success" for good news (free delivery). */
  tone?: "default" | "success";
}
