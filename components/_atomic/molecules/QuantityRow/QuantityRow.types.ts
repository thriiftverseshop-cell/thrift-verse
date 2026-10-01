export interface QuantityRowProps {
  value: number;
  /** Stock available — the plus stops here. */
  max: number;
  onChange: (value: number) => void;
}
