import type { WithdrawResult } from "@/lib/seller-earnings";

export interface WithdrawSheetProps {
  visible: boolean;
  onClose: () => void;
  /** The balance that can be taken out, in rupees. */
  available: number;
  /** eSewa ID the money goes to. */
  paymentUsername: string | null;
  /** Files the request; the sheet closes itself when it succeeds. */
  onWithdraw: (amount: number, note: string) => Promise<WithdrawResult>;
  /** After a request went through. */
  onDone: (amount: number) => void;
}
