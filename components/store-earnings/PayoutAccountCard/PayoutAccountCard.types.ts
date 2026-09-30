export interface PayoutAccountCardProps {
  /** eSewa ID, already shown as a handle ("@rima"). */
  handle: string;
  /** The eSewa QR the team pays to; a QR glyph stands in when it's missing. */
  qrImageUri: string | null;
  /** Opens Settings → Payment method. */
  onChange: () => void;
}
