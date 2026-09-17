export interface UnderlineTab<T extends string> {
  value: T;
  label: string;
}

export interface UnderlineTabsProps<T extends string> {
  tabs: UnderlineTab<T>[];
  value: T;
  onChange: (value: T) => void;
}
