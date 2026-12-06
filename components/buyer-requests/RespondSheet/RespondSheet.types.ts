import type { useBuyerRequestDetail } from "@/hooks/useBuyerRequestDetail";

export interface RespondSheetProps {
  /** The detail hook's state — the sheet is a view of it. */
  form: ReturnType<typeof useBuyerRequestDetail>;
  requestTitle: string;
}
