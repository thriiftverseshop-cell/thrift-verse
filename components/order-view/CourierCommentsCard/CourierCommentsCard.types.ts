import type { NCMOrderComment } from "@/lib/ncm-helpers";

export interface CourierCommentsCardProps {
  open: boolean;
  onToggle: () => void;
  /** Newest first (useCourierComments). */
  comments: NCMOrderComment[];
  loading: boolean;
  submitting: boolean;
  maxLength: number;
  /** Resolves true when sent, so the draft can clear. */
  onSend: (text: string) => Promise<boolean>;
}
