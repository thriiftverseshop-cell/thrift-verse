import type { StatusTone } from "@/components/_atomic/atoms";

export interface OrderHistoryRowProps {
  /** First item photo URL. */
  thumb?: string;
  title: string;
  /** "Delivered Aug 12 · @thriftktm". */
  meta: string;
  /** "Rs 1,100" or "+ Rs 752". */
  amount: string;
  /** "success" for money earned. Default "ink". */
  amountTone?: "ink" | "success";
  badge: { label: string; tone: StatusTone };
  onPress: () => void;
}
