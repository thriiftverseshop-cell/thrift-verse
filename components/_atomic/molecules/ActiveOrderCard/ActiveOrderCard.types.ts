import type { StatusTone } from "@/components/_atomic/atoms";

export interface OrderAction {
  label: string;
  onPress: () => void;
}

export interface ActiveOrderCardProps {
  /** "#TV1024". */
  code: string;
  badge: { label: string; tone: StatusTone };
  /** Item photo URLs (first two show). */
  thumbs: string[];
  /** "Vintage Levi's Jacket +1 more". */
  title: string;
  /** "Rs 3,400 · @rimathrift · in transit". */
  meta: string;
  /** Strip labels and the index in progress (steps.length = done). */
  steps: string[];
  current: number;
  /** The next thing to do — ink button. */
  primary: OrderAction;
  /** Quiet button beside it ("Help", "Call buyer"). */
  secondary?: OrderAction;
  /** Opens the order. */
  onPress: () => void;
}
