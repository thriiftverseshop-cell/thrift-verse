import type { LineIconName } from "@/components/_atomic/atoms";

export interface OrdersEmptyProps {
  icon: LineIconName;
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
}
