export interface AddEntryBarProps {
  /** Caramel action text — "Add item". */
  label: string;
  /** Faint note after it — "live in a minute". */
  hint?: string;
  onPress: () => void;
}
