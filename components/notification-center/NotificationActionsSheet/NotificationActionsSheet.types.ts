import type { AppNotification } from "@/lib/types/database";

export interface NotificationActionsSheetProps {
  /** The long-pressed notification; null keeps the sheet closed. */
  item: AppNotification | null;
  onToggleRead: () => void;
  onDelete: () => void;
  onReport: () => void;
  onClose: () => void;
}
