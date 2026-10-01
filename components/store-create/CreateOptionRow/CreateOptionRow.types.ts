import type { LineIconName } from "@/components/_atomic/atoms";

export interface CreateOptionRowProps {
  icon: LineIconName;
  title: string;
  /** One line on what it takes. */
  description: string;
  onPress: () => void;
}
