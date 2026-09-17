import type { HomeMode } from "@/store";

export interface ViewModeSheetProps {
  visible: boolean;
  /** The view the app is in now — its card shows as selected. */
  current: HomeMode;
  /** Only called for the other view; picking the current one just closes. */
  onSelect: (mode: HomeMode) => void;
  onClose: () => void;
}
