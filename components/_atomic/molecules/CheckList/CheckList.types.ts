export interface CheckListItem {
  label: string;
  /** true = met (green tick), false = not yet (grey ring), undefined = a plain bullet. */
  met?: boolean;
}

export interface CheckListProps {
  items: CheckListItem[];
}
