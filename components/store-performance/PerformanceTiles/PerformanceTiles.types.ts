export interface PerformanceTilesProps {
  orderCount: number;
  /** Net per order, in rupees. */
  aov: number;
  itemsSold: number;
  /** Whole percent against the period before; null with nothing to compare. */
  delta: number | null;
}
