import type { ClothingSize } from "@/lib/size-preference";

export interface SizePreferenceSheetProps {
  visible: boolean;
  /** Current size, or null for "Any size". */
  selected: ClothingSize | null;
  /** Called with the new size (null = any); the sheet closes itself after. */
  onSelect: (size: ClothingSize | null) => void;
  onClose: () => void;
}
