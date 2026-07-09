-- Enable Supabase Realtime (postgres_changes) on the tables the mobile app
-- subscribes to. The supabase_realtime publication started out empty, so no
-- INSERT/UPDATE events were ever delivered to the app:
--   - notifications: NotificationSync listens for INSERTs to refresh the
--     in-app list and unread badge instantly.
--   - profiles: ProfileSync listens for UPDATEs so server-driven changes
--     (e.g. a store verification decision made in the admin panel) reflect
--     in the app without a restart.
-- RLS still applies to delivered events: a client only receives rows its
-- policies allow it to SELECT ("Users can view own notifications" /
-- "Authenticated users can view all profiles").
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'profiles'
  ) then
    alter publication supabase_realtime add table public.profiles;
  end if;
end $$;
