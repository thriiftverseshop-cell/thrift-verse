import { fetchNotifications, fetchUnreadCount } from '@/store';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { supabase } from '@/lib/supabase';
import { useEffect } from 'react';
import { AppState } from 'react-native';

// Renders nothing — subscribes to Supabase Realtime so the unread badge
// updates instantly when a notification is inserted, without relying on push.
export function NotificationSync() {
  const dispatch = useAppDispatch();
  const userId = useAppSelector((state) => state.auth.user?.id);

  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel(`notifications_${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        () => {
          dispatch(fetchUnreadCount(userId));
          dispatch(fetchNotifications(userId));
        },
      )
      // Server-side withdrawals (an unfollow hides "started following you",
      // 049) arrive as updates, so the list and badge drop them live too.
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const row = payload.new as { is_deleted?: boolean } | undefined;
          if (!row?.is_deleted) return;
          dispatch(fetchUnreadCount(userId));
          dispatch(fetchNotifications(userId));
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, dispatch]);

  // Recovery: the realtime socket is suspended while the app is backgrounded,
  // so inserts can be missed — refetch once on return to foreground.
  useEffect(() => {
    if (!userId) return;

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        dispatch(fetchUnreadCount(userId));
        dispatch(fetchNotifications(userId));
      }
    });

    return () => sub.remove();
  }, [userId, dispatch]);

  return null;
}
