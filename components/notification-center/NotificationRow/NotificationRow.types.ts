import type { AppNotification } from "@/lib/types/database";
import type { Swipeable } from "react-native-gesture-handler";

export interface NotificationRowProps {
  item: AppNotification;
  onPress: (item: AppNotification) => void;
  /** Long-press opens the actions sheet. */
  onLongPress: (item: AppNotification) => void;
  onDelete: (id: string) => void;
  /** Reports the row the user just swiped open, so the list can close the last one. */
  onSwipeOpen: (ref: Swipeable) => void;
}
