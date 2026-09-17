export type EsewaPhase = "booking" | "waiting" | "error";

export interface EsewaHandoffProps {
  phase: EsewaPhase;
  /** Rupees being paid (display only — the server priced the booking). 0 hides the line. */
  amount: number;
  errorMessage: string | null;
  onClose: () => void;
  /** Go confirm with the server. */
  onConfirm: () => void;
  onReopen: () => void;
  onRetry: () => void;
}
