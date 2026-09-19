export interface ReelReportSheetProps {
  visible: boolean;
  reelId: string | null;
  /** Named in the anonymity line, so the promise is concrete. */
  ownerHandle?: string | null;
  onClose: () => void;
  /** The report landed — the caller closes and confirms. */
  onSent: () => void;
}
