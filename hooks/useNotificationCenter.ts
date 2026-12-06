import { useAuth } from "@/contexts/AuthContext";
import { Events, track } from "@/lib/analytics/events";
import { groupNotifications, notificationHref } from "@/lib/notification-feed";
import type { AppNotification } from "@/lib/types/database";
import {
  deleteNotification,
  fetchNotifications,
  fetchUnreadCount,
  markAllAsRead,
  markAsRead,
  markAsUnread,
} from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";

/** How often the open screen re-checks for new notifications. */
const POLL_MS = 15000;

/**
 * The notifications screen: the list grouped by day, and everything you can do
 * to one — open it, mark it read or unread, delete it.
 */
export function useNotificationCenter() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user, isGuest } = useAuth();
  const { notifications, loading, unreadCount } = useAppSelector((state) => state.notifications);
  const [refreshing, setRefreshing] = useState(false);
  const [openFor, setOpenFor] = useState<AppNotification | null>(null);

  const userId = user?.id;

  const load = useCallback(() => {
    if (!userId) return;
    dispatch(fetchNotifications(userId));
    dispatch(fetchUnreadCount(userId));
  }, [userId, dispatch]);

  useEffect(() => {
    load();
  }, [load]);

  // Order updates land while the screen is open, so keep it current.
  useEffect(() => {
    if (!userId) return;
    const interval = setInterval(load, POLL_MS);
    return () => clearInterval(interval);
  }, [userId, load]);

  const onRefresh = useCallback(async () => {
    if (!userId) return;
    setRefreshing(true);
    await Promise.all([dispatch(fetchNotifications(userId)), dispatch(fetchUnreadCount(userId))]);
    setRefreshing(false);
  }, [userId, dispatch]);

  return {
    isGuest,
    sections: groupNotifications(notifications),
    /** True only for the first load — later ones refresh in place. */
    loading: loading && notifications.length === 0,
    unreadCount,
    refreshing,
    onRefresh,

    open: (item: AppNotification) => {
      track(Events.NOTIFICATION_OPENED);
      if (!item.is_read) dispatch(markAsRead(item.id));
      const href = notificationHref(item);
      if (href) router.push(href as never);
    },
    remove: (id: string) => dispatch(deleteNotification(id)),
    markAllRead: () => {
      if (userId) dispatch(markAllAsRead(userId));
    },

    /** Long-press sheet: the notification it was opened for, and its actions. */
    openFor,
    openActions: (item: AppNotification) => setOpenFor(item),
    closeActions: () => setOpenFor(null),
    toggleRead: () => {
      if (!openFor) return;
      dispatch(openFor.is_read ? markAsUnread(openFor.id) : markAsRead(openFor.id));
      setOpenFor(null);
    },
    removeOpened: () => {
      if (!openFor) return;
      dispatch(deleteNotification(openFor.id));
      setOpenFor(null);
    },
    reportOpened: () => {
      setOpenFor(null);
      router.push("/settings/report-issue" as never);
    },
  };
}
