-- =====================================================
-- 049 — Unfollowing takes back "started following you"
-- =====================================================
-- 047 notifies on follow but never looked at unfollow, so an unread
-- "@rima started following you" stayed in the list after Rima unfollowed —
-- and tapping it opened someone who no longer follows you.
--
--   * Unfollow soft-deletes that follower's UNREAD new_follower
--     notifications (is_deleted, like the app's own swipe-to-delete). One
--     already read is history and stays.
--   * There is deliberately no "… unfollowed you" notification.
--   * The once-a-day de-dup in notify_new_follower() now ignores deleted
--     rows: follow → unfollow → follow shows one live notification again
--     instead of none, and still never more than one at a time.
--
-- Idempotent: safe to re-run (CREATE OR REPLACE / DROP ... IF EXISTS).
-- =====================================================

-- =====================================================
-- 1. Follow — de-dup only against notifications still showing
-- =====================================================
CREATE OR REPLACE FUNCTION public.notify_new_follower()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name TEXT;
  v_type TEXT;
BEGIN
  IF current_setting('app.follows_importing', true) = 'on' THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.notifications n
    WHERE n.user_id = NEW.followee_id
      AND n.type = 'new_follower'
      AND n.data->>'follower_id' = NEW.follower_id::TEXT
      AND n.created_at > NOW() - INTERVAL '1 day'
      AND n.is_deleted IS NOT TRUE
  ) THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE('@' || store_username, name, 'Someone'), seller_type
  INTO v_name, v_type
  FROM public.profiles WHERE id = NEW.follower_id;

  INSERT INTO public.notifications (user_id, type, title, body, data)
  VALUES (
    NEW.followee_id,
    'new_follower',
    COALESCE(v_name, 'Someone') || ' started following you',
    CASE WHEN v_type = 'store' THEN 'Tap to see their store.' ELSE 'Tap to see their closet.' END,
    jsonb_build_object('href', '/store/' || NEW.follower_id, 'follower_id', NEW.follower_id)
  );

  RETURN NEW;
END;
$$;

-- =====================================================
-- 2. Unfollow — withdraw the unread notification
-- =====================================================
CREATE OR REPLACE FUNCTION public.withdraw_new_follower()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.notifications
  SET is_deleted = TRUE
  WHERE user_id = OLD.followee_id
    AND type = 'new_follower'
    AND data->>'follower_id' = OLD.follower_id::TEXT
    AND is_read IS NOT TRUE
    AND is_deleted IS NOT TRUE;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_withdraw_new_follower ON public.follows;
CREATE TRIGGER trg_withdraw_new_follower
  AFTER DELETE ON public.follows
  FOR EACH ROW EXECUTE FUNCTION public.withdraw_new_follower();

-- =====================================================
-- Verify (run in the SQL Editor after applying):
--   1. A follows B → B has one unread 'new_follower' from A.
--   2. A unfollows B → that row is is_deleted = true; B's list and unread
--      badge drop it.
--   3. A follows B again the same day → one new live notification.
--   4. B reads it, then A unfollows → it stays (read history is kept).
-- =====================================================
