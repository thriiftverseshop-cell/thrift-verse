export interface SubmittedDocument {
  /** Caption on the tile ("Owner ID"). */
  label: string;
  /** Resolved image URL, or null when it wasn't sent. */
  uri: string | null;
}

export interface SubmittedDocumentsProps {
  documents: SubmittedDocument[];
  facts: { label: string; value: string }[];
  /** The social link as sent; the row hides without one. */
  link: string | null;
  /** Approved: documents are read-only and changes go through support. */
  locked: boolean;
  /** Opens the form to change what was sent. Ignored while locked. */
  onEdit: () => void;
}
