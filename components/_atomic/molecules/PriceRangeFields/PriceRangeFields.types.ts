export interface PriceRangeFieldsProps {
  min: number | null;
  max: number | null;
  /** Called with null when a field is cleared. */
  onChange: (range: { min: number | null; max: number | null }) => void;
}
