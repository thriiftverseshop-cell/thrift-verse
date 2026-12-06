export interface SuggestNameFormProps {
  /** Which name rules apply (brand 2–40 letters, sub-category 2–30). */
  kind: "brand" | "subcategory";
  /** The field label — "Brand name". */
  label: string;
  placeholder?: string;
  /** What happens after sending, in one line. */
  note: string;
  /** Pre-filled — what the seller already typed in the search box. */
  initialName?: string;
  /** Default "Use this name". */
  submitLabel?: string;
  /** Gets the cleaned name. Throw an Error to show its message under the field. */
  onSubmit: (name: string) => Promise<void>;
}
