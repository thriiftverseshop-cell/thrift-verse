export interface UndoSnackbarProps {
  message: string;
  /** Default "Undo". */
  actionLabel?: string;
  onAction: () => void;
  /** Distance from the screen bottom — clear the tab bar. */
  bottom: number;
}
