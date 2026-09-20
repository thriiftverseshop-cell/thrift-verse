import type { ShipTask } from "../homeModels";

export interface TodaySectionProps {
  /** Orders waiting on the seller, oldest first; empty hides the section. */
  tasks: ShipTask[];
  onOpenOrder: (orderId: string) => void;
}
