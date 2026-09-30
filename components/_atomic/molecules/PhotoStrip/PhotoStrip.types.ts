export interface PhotoStripProps {
  /** Local or remote photo URIs, in order. */
  uris: string[];
  max: number;
  onAdd: () => void;
  onRemove: (index: number) => void;
  disabled?: boolean;
}
