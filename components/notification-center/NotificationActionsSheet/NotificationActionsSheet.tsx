import { ListGroup, ListRow } from "@/components/_atomic/molecules";
import { BottomSheet } from "@/components/ui/BottomSheet";
import React from "react";
import type { NotificationActionsSheetProps } from "./NotificationActionsSheet.types";

/** Long-press actions for one notification (Flow 01 sheet). */
export function NotificationActionsSheet({
  item,
  onToggleRead,
  onDelete,
  onReport,
  onClose,
}: NotificationActionsSheetProps) {
  return (
    <BottomSheet
      visible={item !== null}
      onClose={onClose}
      title="Notification"
      subtitle={item?.title}
    >
      <ListGroup>
        <ListRow
          icon="check"
          label={item?.is_read ? "Mark as unread" : "Mark as read"}
          onPress={onToggleRead}
          showChevron={false}
        />
        <ListRow icon="flag" label="Report a problem" onPress={onReport} showChevron={false} />
        <ListRow icon="trash" label="Delete" tone="danger" onPress={onDelete} />
      </ListGroup>
    </BottomSheet>
  );
}
