-- =====================================================
-- 048 — Reels for stores, and the Following feed from real follows
-- =====================================================
-- 044 kept reels to closets ("store reels ship with the Store Dashboard").
-- The Store Dashboard now has its Create tab and Reel studio, so any account
-- can post. Along with that:
--   * reel_json's author says whether it's a store or a closet (and verified),
--     so the player can say "Visit store" / "Out of stock" for store reels.
--   * The reel `state` CASE moves into reel_state(), shared by reel_json and
--     the new get_my_reel_stats().
--   * get_reels('following') reads public.follows (047) for the caller
--     instead of trusting ids the phone sends. p_user_ids is still accepted
--     (and still used by the 'user' scope) so older app builds keep working.
--   * get_my_reel_stats() — the Reel studio's totals.
--   * Reply errors say "seller" rather than "closet".
--
-- Requires: 044_reels.sql, 045_reel_comments.sql, 047_follows.sql.
-- Idempotent: safe to re-run (CREATE OR REPLACE only).
-- =====================================================

-- =====================================================
-- 1. Anyone with a profile can post
-- =====================================================
CREATE OR REPLACE FUNCTION public.reels_can_post(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_user_id);
$$;

-- create_reel as in 044, with the store refusal gone from its message.
CREATE OR REPLACE FUNCTION public.create_reel(
  p_video_url     TEXT,
  p_video_key     TEXT,
  p_thumbnail_url TEXT,
  p_thumbnail_key TEXT,
  p_duration_ms   INTEGER,
  p_product_ids   UUID[],
  p_caption       TEXT    DEFAULT '',
  p_width         INTEGER DEFAULT NULL,
  p_height        INTEGER DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid     UUID := auth.uid();
  v_ids     UUID[];
  v_count   INTEGER;
  v_owned   INTEGER;
  v_reel_id UUID;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to post a reel' USING ERRCODE = '42501';
  END IF;

  IF NOT public.reels_can_post(v_uid) THEN
    RAISE EXCEPTION 'Finish setting up your account to post reels' USING ERRCODE = '42501';
  END IF;

  -- Dedupe while keeping the order the seller tagged them in.
  SELECT array_agg(id ORDER BY ord) INTO v_ids
  FROM (
    SELECT DISTINCT ON (t.id) t.id, t.ord
    FROM unnest(COALESCE(p_product_ids, '{}'::UUID[])) WITH ORDINALITY AS t(id, ord)
    ORDER BY t.id, t.ord
  ) s;

  v_count := COALESCE(array_length(v_ids, 1), 0);
  IF v_count < 1 OR v_count > 5 THEN
    RAISE EXCEPTION 'Tag 1 to 5 of your own listings' USING ERRCODE = '23514';
  END IF;

  SELECT COUNT(*) INTO v_owned
  FROM public.products
  WHERE id = ANY (v_ids)
    AND store_id = v_uid
    AND COALESCE(is_active, TRUE)
    AND COALESCE(verification_status, 'verified') <> 'rejected'
    AND status = 'available';

  IF v_owned <> v_count THEN
    RAISE EXCEPTION 'You can only tag your own listings that are still for sale' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.reels (
    user_id, video_url, video_key, thumbnail_url, thumbnail_key,
    duration_ms, width, height, caption
  ) VALUES (
    v_uid, p_video_url, p_video_key, p_thumbnail_url, p_thumbnail_key,
    p_duration_ms, p_width, p_height, COALESCE(btrim(p_caption), '')
  )
  RETURNING id INTO v_reel_id;

  INSERT INTO public.reel_products (reel_id, product_id, position)
  SELECT v_reel_id, t.id, (t.ord - 1)::SMALLINT
  FROM unnest(v_ids) WITH ORDINALITY AS t(id, ord);

  RETURN v_reel_id;
END;
$$;

-- =====================================================
-- 2. A reel's state, in one place
-- =====================================================
-- An admin hide and an admin removal both read as 'removed': to the seller
-- they are the same event with the same remedy (see 044, reel_json).
CREATE OR REPLACE FUNCTION public.reel_state(r public.reels)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN r.moderation_status <> 'visible' THEN 'removed'
    WHEN r.hidden_by_owner THEN 'hidden'
    WHEN NOT public.reel_has_live_item(r.id) THEN 'in_review'
    ELSE 'live'
  END;
$$;

-- =====================================================
-- 3. reel_json — the author now says store or closet
-- =====================================================
CREATE OR REPLACE FUNCTION public.reel_json(r public.reels, p_viewer UUID)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'id',                r.id,
    'user_id',           r.user_id,
    'video_url',         r.video_url,
    'thumbnail_url',     r.thumbnail_url,
    'duration_ms',       r.duration_ms,
    'width',             r.width,
    'height',            r.height,
    'caption',           r.caption,
    'created_at',        r.created_at,
    'view_count',        r.view_count,
    'like_count',        r.like_count,
    'comment_count',     r.comment_count,
    'product_tap_count', r.product_tap_count,
    'is_liked',          p_viewer IS NOT NULL AND EXISTS (
                           SELECT 1 FROM public.reel_likes l
                           WHERE l.reel_id = r.id AND l.user_id = p_viewer
                         ),
    'is_mine',           p_viewer IS NOT NULL AND p_viewer = r.user_id,
    'state',             public.reel_state(r),
    'moderation_reason', CASE WHEN p_viewer = r.user_id THEN r.moderation_reason END,
    'author',            jsonb_build_object(
                           'id',          pr.id,
                           'name',        pr.name,
                           'username',    pr.store_username,
                           'avatar',      pr.profile_image,
                           'district',    pr.seller_data->>'district',
                           'seller_type', pr.seller_type,
                           'is_verified', COALESCE(pr.is_verified, FALSE)
                         ),
    'products',          public.reel_products_json(r.id)
  )
  FROM public.profiles pr
  WHERE pr.id = r.user_id;
$$;

-- =====================================================
-- 4. get_reels — 'following' from real follows
-- =====================================================
-- Same five scopes and cursor as 044. 'following' now means "people the
-- caller follows" (047) and is empty for guests; p_user_ids only drives 'user'.
CREATE OR REPLACE FUNCTION public.get_reels(
  p_scope             TEXT        DEFAULT 'for_you',
  p_user_ids          UUID[]      DEFAULT NULL,
  p_query             TEXT        DEFAULT NULL,
  p_cursor_created_at TIMESTAMPTZ DEFAULT NULL,
  p_cursor_id         UUID        DEFAULT NULL,
  p_limit             INTEGER     DEFAULT 10
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid   UUID    := auth.uid();
  v_limit INTEGER := LEAST(GREATEST(COALESCE(p_limit, 10), 1), 30);
  v_ids   UUID[]  := COALESCE(p_user_ids, '{}'::UUID[]);
  v_like  TEXT;
  v_out   JSONB;
BEGIN
  IF p_scope NOT IN ('for_you', 'following', 'user', 'mine', 'search') THEN
    RAISE EXCEPTION 'Unknown reel scope: %', p_scope USING ERRCODE = '22023';
  END IF;

  -- 'mine' and 'following' are about the caller; guests have neither.
  IF p_scope IN ('mine', 'following') AND v_uid IS NULL THEN
    RETURN '[]'::JSONB;
  END IF;

  IF p_scope = 'user' AND array_length(v_ids, 1) IS NULL THEN
    RETURN '[]'::JSONB;
  END IF;

  IF p_scope = 'search' THEN
    IF COALESCE(btrim(p_query), '') = '' THEN
      RETURN '[]'::JSONB;
    END IF;
    -- Escape the wildcards so a search for "50%" isn't a search for everything.
    v_like := '%' || replace(replace(replace(btrim(p_query), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  END IF;

  WITH base AS (
    SELECT r.id, r.created_at
    FROM public.reels r
    WHERE
      CASE
        WHEN p_scope = 'mine' THEN r.user_id = v_uid
        ELSE r.moderation_status = 'visible'
             AND NOT r.hidden_by_owner
             AND public.reel_has_live_item(r.id)
      END
      AND (p_scope <> 'user' OR r.user_id = ANY (v_ids))
      AND (
        p_scope <> 'following'
        OR r.user_id IN (SELECT f.followee_id FROM public.follows f WHERE f.follower_id = v_uid)
      )
      AND (
        p_scope <> 'search'
        OR r.caption ILIKE v_like
        OR EXISTS (
          SELECT 1
          FROM public.reel_products rp
          JOIN public.products p ON p.id = rp.product_id
          WHERE rp.reel_id = r.id AND p.title ILIKE v_like
        )
      )
      AND (
        p_cursor_created_at IS NULL
        OR p_cursor_id IS NULL
        OR (r.created_at, r.id) < (p_cursor_created_at, p_cursor_id)
      )
    ORDER BY r.created_at DESC, r.id DESC
    LIMIT v_limit
  )
  SELECT COALESCE(jsonb_agg(public.reel_json(r, v_uid) ORDER BY r.created_at DESC, r.id DESC), '[]'::JSONB)
  INTO v_out
  FROM base b
  JOIN public.reels r ON r.id = b.id;

  RETURN v_out;
END;
$$;

-- =====================================================
-- 5. get_my_reel_stats — the Reel studio's totals
-- =====================================================
CREATE OR REPLACE FUNCTION public.get_my_reel_stats()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH mine AS (
    SELECT r.*, public.reel_state(r) AS state
    FROM public.reels r
    WHERE r.user_id = auth.uid()
  )
  SELECT jsonb_build_object(
    'total',       COUNT(*),
    'live',        COUNT(*) FILTER (WHERE state = 'live'),
    'in_review',   COUNT(*) FILTER (WHERE state = 'in_review'),
    'hidden',      COUNT(*) FILTER (WHERE state = 'hidden'),
    'removed',     COUNT(*) FILTER (WHERE state = 'removed'),
    'views',       COALESCE(SUM(view_count), 0),
    'likes',       COALESCE(SUM(like_count), 0),
    'comments',    COALESCE(SUM(comment_count), 0),
    'taps',        COALESCE(SUM(product_tap_count), 0),
    'top_reel_id', (
                     SELECT m.id FROM mine m
                     ORDER BY m.product_tap_count DESC, m.view_count DESC, m.created_at DESC
                     LIMIT 1
                   )
  )
  FROM mine;
$$;

-- =====================================================
-- 6. Reply rule wording: a seller, not only a closet
-- =====================================================
CREATE OR REPLACE FUNCTION public.validate_reel_comment()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_parent_reel   UUID;
  v_parent_parent UUID;
  v_owner         UUID;
BEGIN
  IF NEW.parent_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT reel_id, parent_id INTO v_parent_reel, v_parent_parent
  FROM public.reel_comments
  WHERE id = NEW.parent_id;

  IF v_parent_reel IS NULL THEN
    RAISE EXCEPTION 'That comment no longer exists' USING ERRCODE = 'P0002';
  END IF;

  IF v_parent_parent IS NOT NULL THEN
    RAISE EXCEPTION 'Replies only go one level deep' USING ERRCODE = '23514';
  END IF;

  IF v_parent_reel <> NEW.reel_id THEN
    RAISE EXCEPTION 'That comment belongs to another reel' USING ERRCODE = '23514';
  END IF;

  SELECT user_id INTO v_owner FROM public.reels WHERE id = NEW.reel_id;
  IF v_owner IS DISTINCT FROM NEW.user_id THEN
    RAISE EXCEPTION 'Only the seller who posted the reel can reply' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

-- =====================================================
-- 7. Grants for the new functions (replaced ones keep theirs)
-- =====================================================
REVOKE ALL ON FUNCTION public.reel_state(public.reels) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_my_reel_stats()      FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.reel_state(public.reels) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_reel_stats()      TO authenticated;

-- =====================================================
-- Verify (run in the SQL Editor after applying):
--   1. As a store account: create_reel with one of your own available
--      listings returns an id (it raised 'Store accounts post reels…' before).
--   2. get_reels('following') returns only reels by people you follow in
--      public.follows — even when p_user_ids lists someone else — and '[]'
--      signed out.
--   3. get_reels('user', ARRAY[<id>]) still returns that account's reels.
--   4. Every reel's author JSON has seller_type and is_verified.
--   5. get_my_reel_stats(): live + in_review + hidden + removed = total, and
--      views/likes/comments/taps equal the sums over your reels.
--   6. get_reel(<a hidden reel>) is still NULL for anyone but its owner.
-- =====================================================
