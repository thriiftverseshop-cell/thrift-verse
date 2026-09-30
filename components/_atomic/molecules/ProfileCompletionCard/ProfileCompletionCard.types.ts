export interface ProfileCompletionCardProps {
  /** Default "Complete your profile". */
  title?: string;
  /** What's still missing — "Add your photo, bio and phone number." */
  description: string;
  /** 0–1. */
  progress: number;
  /** Text on the small ink button. Default "Finish". */
  actionLabel?: string;
  onPress: () => void;
}
