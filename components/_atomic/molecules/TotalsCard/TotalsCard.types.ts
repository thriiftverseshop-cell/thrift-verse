export interface TotalsRow {
  label: string;
  /** Formatted amount ("Rs 170", "− Rs 300", "FREE"). */
  value: string;
  /** "success" for discounts and waived fees. */
  tone?: "default" | "success";
  /** List price shown struck through before the value. */
  struck?: string;
}

export interface TotalsCardProps {
  rows: TotalsRow[];
  /** "Total", "Paid". */
  totalLabel: string;
  total: string;
  /** Small green line above the total ("Delivery covered by Thriftverse"). */
  note?: string;
}
