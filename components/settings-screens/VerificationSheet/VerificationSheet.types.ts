export interface VerificationSheetProps {
  visible: boolean;
  onClose: () => void;
  /** Resubmitting after a rejection — changes the button wording. */
  rejected: boolean;
}
