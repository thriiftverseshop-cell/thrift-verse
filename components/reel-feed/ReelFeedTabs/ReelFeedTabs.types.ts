export interface ReelFeedTab<T extends string> {
  value: T;
  label: string;
}

export interface ReelFeedTabsProps<T extends string> {
  tabs: ReelFeedTab<T>[];
  value: T;
  onChange: (value: T) => void;
}
