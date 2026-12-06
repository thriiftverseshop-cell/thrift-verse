export interface PriceRangeFieldsProps {
  min: number | null;
  max: number | null;
  /** Called with null when a field is cleared. */
  onChange: (range: { min: number | null; max: number | null }) => void;
  /** Hint text in the empty boxes. Defaults: "0" and "Any" (filters); "" leaves a box blank. */
  minPlaceholder?: string;
  maxPlaceholder?: string;
}
