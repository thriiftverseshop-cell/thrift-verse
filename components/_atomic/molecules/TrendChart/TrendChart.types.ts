export interface TrendChartProps {
  values: number[];
  /** One per value; "" leaves that spot on the axis empty. */
  labels: string[];
  /** "bars" for a week of days, "line" for anything longer. */
  kind: "bars" | "line";
  /** The bar (or point) drawn in amber — usually today. Default: the last one. */
  highlightIndex?: number;
  /** Height of the plot in px, without the axis labels. Default 112. */
  height?: number;
  /** Read out in place of the drawing ("Net revenue, last 7 days, Rs 4,200"). */
  accessibilityLabel: string;
}
