export interface CalloutCardProps {
  title: string;
  description: string;
  /** Text on the small ink button ("Open"). */
  actionLabel: string;
  onPress: () => void;
}
