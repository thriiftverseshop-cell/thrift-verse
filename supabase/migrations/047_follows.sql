-- =====================================================
-- 047 — Follows (closets and stores, both ways)
-- =====================================================
-- Until now "following" lived only on the phone (AsyncStorage), so nobody
-- could see who followed them and every Followers count read 0. This makes it
-- real: one row per (follower, followee), counts and lists anyone signed in
-- can read, a "new follower" notification, and the Reels "Following" feed
-- worked out here instead of from a list the phone sends (see 048).
--
-- Design notes:
--   * Both ids reference public.profiles(id) (NOT auth.users), like
--     saved_products (043) and reels (044); profiles.id IS auth.users.id.
--   * The raw table is private: you can read rows you're part of, write only
--     your own follows. Counts and lists come through the SECURITY DEFINER
--     functions below, which hand out public profile fields only.
--   * Counts are public (a store's follower count is part of its storefront);
--     the lists behind them need a signed-in viewer.
--   * import_follows() moves the follows people already made on their phone
--     onto their account once, without a burst of notifications.
--   * Mobile-originated events send no push today (see 031), so the new
--     notification type needs no push allow-list change.
--
-- Idempotent: safe to re-run (IF NOT EXISTS / CREATE OR REPLACE / DROP ... IF EXISTS).
-- =====================================================

-- =====================================================
-- 1. Table + indexes
-- =====================================================
CREATE TABLE IF NOT EXISTS public.follows (
  follower_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  followee_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (follower_id, followee_id),
  CONSTRAINT follows_not_self CHECK (follower_id <> followee_id)
);

-- "Following" lists and the Following reels feed, newest first.
CREATE INDEX IF NOT EXISTS idx_follows_follower_created
  ON public.follows(follower_id, created_at DESC, followee_id);
-- "Followers" lists and counts, newest first.
CREATE INDEX IF NOT EXISTS idx_follows_followee_created
  ON public.follows(followee_id, created_at DESC, follower_id);

-- =====================================================
-- 2. Row Level Security — only the rows you're part of
-- =====================================================
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own follows" ON public.follows;
CREATE POLICY "Users can view their own follows"
  ON public.follows FOR SELECT TO authenticated
  USING (auth.uid() = follower_id OR auth.uid() = followee_id);

DROP POLICY IF EXISTS "Users can follow" ON public.follows;
CREATE POLICY "Users can follow"
  ON public.follows FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = follower_id);

DROP POLICY IF EXISTS "Users can unfollow" ON public.follows;
CREATE POLICY "Users can unfollow"
  ON public.follows FOR DELETE TO authenticated
  USING (auth.uid() = follower_id);
-- (No UPDATE policy — a follow has nothing to edit.)

GRANT SELECT, INSERT, DELETE ON public.follows TO authenticated;

-- =====================================================
-- 3. Counts — public, so a storefront can show its followers
-- =====================================================
-- new_followers_7d is the owner's private number ("5 new followers this
-- week"): NULL for anyone looking at someone else.
CREATE OR REPLACE FUNCTION public.get_follow_stats(p_user_id UUID)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'followers',        (SELECT COUNT(*) FROM public.follows WHERE followee_id = p_user_id),
    'following',        (SELECT COUNT(*) FROM public.follows WHERE follower_id = p_user_id),
    'is_following',     auth.uid() IS NOT NULL AND EXISTS (
                          SELECT 1 FROM public.follows
                          WHERE follower_id = auth.uid() AND followee_id = p_user_id
                        ),
    'follows_you',      auth.uid() IS NOT NULL AND EXISTS (
                          SELECT 1 FROM public.follows
                          WHERE follower_id = p_user_id AND followee_id = auth.uid()
                        ),
    'new_followers_7d', CASE WHEN auth.uid() = p_user_id THEN (
                          SELECT COUNT(*) FROM public.follows
                          WHERE followee_id = p_user_id AND created_at > NOW() - INTERVAL '7 days'
                        ) END
  );
$$;

-- =====================================================
-- 4. Lists — who follows someone, and whom they follow
-- =====================================================
-- Newest first, keyset-paged on (followed_at, person id): pass the last row's
-- values back as p_cursor_*. Signed-in viewers only.
CREATE OR REPLACE FUNCTION public.get_follow_list(
  p_user_id           UUID,
  p_kind              TEXT,
  p_cursor_created_at TIMESTAMPTZ DEFAULT NULL,
  p_cursor_id         UUID        DEFAULT NULL,
  p_limit             INTEGER     DEFAULT 30
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid   UUID    := auth.uid();
  v_limit INTEGER := LEAST(GREATEST(COALESCE(p_limit, 30), 1), 50);
  v_out   JSONB;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to see followers' USING ERRCODE = '42501';
  END IF;

  IF p_kind NOT IN ('followers', 'following') THEN
    RAISE EXCEPTION 'Unknown follow list: %', p_kind USING ERRCODE = '22023';
  END IF;

  WITH people AS (
    SELECT
      CASE WHEN p_kind = 'followers' THEN f.follower_id ELSE f.followee_id END AS person_id,
      f.created_at
    FROM public.follows f
    WHERE (p_kind = 'followers' AND f.followee_id = p_user_id)
       OR (p_kind = 'following' AND f.follower_id = p_user_id)
  ),
  page AS (
    SELECT pe.person_id, pe.created_at
    FROM people pe
    WHERE p_cursor_created_at IS NULL
       OR p_cursor_id IS NULL
       OR (pe.created_at, pe.person_id) < (p_cursor_created_at, p_cursor_id)
    ORDER BY pe.created_at DESC, pe.person_id DESC
    LIMIT v_limit
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id',          pr.id,
        'name',        pr.name,
        'username',    pr.store_username,
        'avatar',      pr.profile_image,
        'seller_type', pr.seller_type,
        'is_verified', COALESCE(pr.is_verified, FALSE),
        'district',    pr.seller_data->>'district',
        'followed_at', pg.created_at,
        'follows_you', EXISTS (
                         SELECT 1 FROM public.follows y
                         WHERE y.follower_id = pr.id AND y.followee_id = v_uid
                       )
      )
      ORDER BY pg.created_at DESC, pg.person_id DESC
    ),
    '[]'::JSONB
  )
  INTO v_out
  FROM page pg
  JOIN public.profiles pr ON pr.id = pg.person_id;

  RETURN v_out;
END;
$$;

-- =====================================================
-- 5. The signed-in user's follows, in one value
-- =====================================================
-- One array rather than rows, so the API's row cap can never cut it short.
CREATE OR REPLACE FUNCTION public.get_my_following_ids()
RETURNS UUID[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(array_agg(followee_id ORDER BY created_at DESC), '{}'::UUID[])
  FROM public.follows
  WHERE follower_id = auth.uid();
$$;

-- =====================================================
-- 6. One-time import of follows made on the phone
-- =====================================================
-- Silently: the people followed long ago shouldn't all get "started
-- following you" at once. Unknown ids and yourself are skipped.
CREATE OR REPLACE FUNCTION public.import_follows(p_followee_ids UUID[])
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid   UUID := auth.uid();
  v_added INTEGER;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to keep your follows' USING ERRCODE = '42501';
  END IF;

  IF COALESCE(array_length(p_followee_ids, 1), 0) > 500 THEN
    RAISE EXCEPTION 'Too many follows to import at once' USING ERRCODE = '22023';
  END IF;

  PERFORM set_config('app.follows_importing', 'on', true);

  INSERT INTO public.follows (follower_id, followee_id)
  SELECT v_uid, p.id
  FROM public.profiles p
  WHERE p.id = ANY (COALESCE(p_followee_ids, '{}'::UUID[]))
    AND p.id <> v_uid
  ON CONFLICT DO NOTHING;

  GET DIAGNOSTICS v_added = ROW_COUNT;
  PERFORM set_config('app.follows_importing', 'off', true);
  RETURN v_added;
END;
$$;

-- =====================================================
-- 7. "… started following you"
-- =====================================================
-- One per follower per day at most, so follow/unfollow/follow doesn't spam.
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

DROP TRIGGER IF EXISTS trg_notify_new_follower ON public.follows;
CREATE TRIGGER trg_notify_new_follower
  AFTER INSERT ON public.follows
  FOR EACH ROW EXECUTE FUNCTION public.notify_new_follower();

-- =====================================================
-- 8. Grants
-- =====================================================
REVOKE ALL ON FUNCTION public.get_follow_stats(UUID)                                   FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_follow_list(UUID, TEXT, TIMESTAMPTZ, UUID, INTEGER)  FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_my_following_ids()                                   FROM PUBLIC;
REVOKE ALL ON FUNCTION public.import_follows(UUID[])                                   FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_follow_stats(UUID)                                  TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_follow_list(UUID, TEXT, TIMESTAMPTZ, UUID, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_following_ids()                                  TO authenticated;
GRANT EXECUTE ON FUNCTION public.import_follows(UUID[])                                  TO authenticated;

-- =====================================================
-- Verify (run in the SQL Editor after applying):
--   1. Following yourself fails on follows_not_self.
--   2. As user A: inserting (A, B) works; inserting (B, C) is refused by RLS;
--      a second (A, B) fails on the primary key.
--   3. (A, B) adds exactly one 'new_follower' notification for B; deleting and
--      re-inserting (A, B) the same day adds none.
--   4. import_follows(ARRAY[B, C, A, gen_random_uuid()]) as A returns the
--      number of new rows (yourself and the unknown id skipped) and adds no
--      notifications.
--   5. get_follow_stats(B) works signed out; new_followers_7d is NULL unless
--      you are B.
--   6. get_follow_list(B, 'followers') signed out raises 42501; signed in it
--      returns newest first, and paging with the last row's cursor never
--      repeats a row.
--   7. Deleting a profile deletes its follows both ways.
-- =====================================================
