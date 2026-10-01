export interface EarningsCardProps {
  /** What can be withdrawn now, already formatted ("Rs 1,500"). */
  available: string;
  /** Money still on hold until delivery ("Rs 850"); omit when there is none. */
  pending?: string;
  onPress: () => void;
}
