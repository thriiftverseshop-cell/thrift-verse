import { supabase } from '@/lib/supabase';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchUserProfile } from '@/store/profileSlice';
import { useEffect } from 'react';
import { AppState } from 'react-native';

// Renders nothing — keeps the Redux profile in sync with the database so
// server-driven changes (e.g. a store verification decision made in the
// admin panel) appear in the app instantly, without a restart.
export function ProfileSync() {
  const dispatch = useAppDispatch();
  const userId = useAppSelector((state) => state.auth.user?.id);

  // Live: refetch whenever this user's own profile row is updated.
  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel(`profile_${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${userId}`,
        },
        () => {
          dispatch(fetchUserProfile(userId));
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, dispatch]);

  // Recovery: the realtime socket is suspended while the app is backgrounded,
  // so events can be missed — refetch once on return to foreground.
  useEffect(() => {
    if (!userId) return;

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        dispatch(fetchUserProfile(userId));
      }
    });

    return () => sub.remove();
  }, [userId, dispatch]);

  return null;
}
