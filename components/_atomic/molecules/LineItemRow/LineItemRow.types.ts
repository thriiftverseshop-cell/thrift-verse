export interface LineItemRowProps {
  /** Photo URL. */
  thumb?: string;
  title: string;
  /** "Qty 2 · @rimathrift". */
  meta: string;
  /** Formatted amount, "Rs 3,000". */
  amount: string;
  /** "summary" = tinted bordered card; "plain" (default) = bare row. */
  variant?: "summary" | "plain";
}
