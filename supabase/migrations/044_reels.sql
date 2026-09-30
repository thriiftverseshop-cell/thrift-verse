-- =====================================================
-- 044 — Reels (Flow 04: post a reel from the gallery, watch, shop)
-- =====================================================
-- A closet films one of its listings, tags 1–5 of its own products and posts.
-- Viewers watch a vertical feed and tap the white product card through to the
-- PDP. Reels go live INSTANTLY; an admin can hide or remove one afterwards.
--
-- Design notes:
--   * Writes go through RPCs, never straight INSERTs. A reel is worthless
--     without its tags, so create_reel() writes the reel AND its tags in one
--     statement pair inside one transaction — a tagless reel can never exist.
--   * The counters (views / likes / taps / comments) are the server's. Users
--     hold no INSERT on reels and only GRANT UPDATE (hidden_by_owner), so a
--     seller can neither inflate their numbers nor undo an admin removal.
--     hidden_by_owner (the seller) and moderation_status (us, service role)
--     are deliberately separate columns for exactly that reason.
--   * Public visibility needs one tagged product that is live in the
--     marketplace sense — is_active AND verification_status = 'verified' —
--     the same rule lib/api-helpers.ts uses. A closet's first listing is
--     'pending', so its reel waits with it and shows only to its owner
--     ("IN REVIEW", screen O1). A SOLD tagged item still counts as live: the
--     card flips to "Sold · see similar" (screen V3) instead of vanishing.
--   * Reads go through get_reels() / get_reel(), which are SECURITY DEFINER
--     precisely so a sold item can still be shown. products RLS hides
--     out_of_stock rows from everyone but the owner, so a PostgREST embed
--     would return NULL and the Sold card would have nothing to draw.
--   * Views count once per signed-in viewer per day, never for the owner, and
--     never for guests (a guest view can be looped from a script).
--   * user_id references public.profiles(id) (NOT auth.users), like
--     saved_products (043) and product_comments (030).
--
-- Requires: products.is_active and products.verification_status (added outside
-- this repo — see the Verify block at the bottom before running).
--
-- Idempotent: safe to re-run (IF NOT EXISTS / CREATE OR REPLACE / DROP ... IF EXISTS).
-- =====================================================

-- =====================================================
-- 1. Tables + indexes
-- =====================================================
CREATE TABLE IF NOT EXISTS public.reels (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,

  -- Media (S3 keys kept so a cleanup job can find the objects later).
  video_url         TEXT NOT NULL,
  video_key         TEXT NOT NULL,
  thumbnail_url     TEXT NOT NULL,
  thumbnail_key     TEXT NOT NULL,
  duration_ms       INTEGER NOT NULL CHECK (duration_ms BETWEEN 2500 AND 91000),
  width             INTEGER,
  height            INTEGER,

  caption           TEXT NOT NULL DEFAULT '' CHECK (char_length(caption) <= 300),

  -- Two separate switches: the seller's, and ours.
  hidden_by_owner   BOOLEAN NOT NULL DEFAULT FALSE,
  moderation_status TEXT NOT NULL DEFAULT 'visible'
                      CHECK (moderation_status IN ('visible', 'hidden', 'removed')),
  moderation_reason TEXT,

  -- Counters — written only by the RPCs and triggers below.
  view_count        INTEGER NOT NULL DEFAULT 0,
  like_count        INTEGER NOT NULL DEFAULT 0,
  comment_count     INTEGER NOT NULL DEFAULT 0,
  product_tap_count INTEGER NOT NULL DEFAULT 0,

  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- The feed's keyset cursor: newest first, (created_at, id) as the tiebreak.
CREATE INDEX IF NOT EXISTS idx_reels_created_id
  ON public.reels(created_at DESC, id DESC);
-- A closet's own grid (Me → Reels) and another closet's public reels.
CREATE INDEX IF NOT EXISTS idx_reels_user_created
  ON public.reels(user_id, created_at DESC);

-- The tagged items. Position drives the order of the swipeable card strip.
CREATE TABLE IF NOT EXISTS public.reel_products (
  reel_id    UUID NOT NULL REFERENCES public.reels(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  position   SMALLINT NOT NULL DEFAULT 0,
  tap_count  INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (reel_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_reel_products_product
  ON public.reel_products(product_id);
CREATE INDEX IF NOT EXISTS idx_reel_products_reel_position
  ON public.reel_products(reel_id, position);

CREATE TABLE IF NOT EXISTS public.reel_likes (
  user_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reel_id    UUID NOT NULL REFERENCES public.reels(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, reel_id)
);

CREATE INDEX IF NOT EXISTS idx_reel_likes_reel ON public.reel_likes(reel_id);

-- One row per viewer per reel per day — the dedupe behind view_count, and the
-- "1,880 people" line on the owner's details screen.
CREATE TABLE IF NOT EXISTS public.reel_views (
  reel_id   UUID NOT NULL REFERENCES public.reels(id) ON DELETE CASCADE,
  viewer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  viewed_on DATE NOT NULL DEFAULT CURRENT_DATE,
  PRIMARY KEY (reel_id, viewer_id, viewed_on)
);

-- =====================================================
-- 2. Helpers
-- =====================================================
-- Is this account allowed to post reels? v1: closets and nothing else — store
-- reels ship with the Store Dashboard (screen C5).
CREATE OR REPLACE FUNCTION public.reels_can_post(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = p_user_id
      AND COALESCE(seller_type, 'closet') IS DISTINCT FROM 'store'
  );
$$;

-- Does the reel have at least one tagged product that is live in the
-- marketplace? SECURITY DEFINER so it can see the owner's pending rows.
CREATE OR REPLACE FUNCTION public.reel_has_live_item(p_reel_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.reel_products rp
    JOIN public.products p ON p.id = rp.product_id
    WHERE rp.reel_id = p_reel_id
      AND COALESCE(p.is_active, TRUE)
      AND COALESCE(p.verification_status, 'verified') = 'verified'
  );
$$;

-- Keep updated_at honest, but never bump it for a counter write.
CREATE OR REPLACE FUNCTION public.reels_touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF (NEW.caption, NEW.hidden_by_owner, NEW.moderation_status, NEW.moderation_reason)
     IS DISTINCT FROM
     (OLD.caption, OLD.hidden_by_owner, OLD.moderation_status, OLD.moderation_reason)
  THEN
    NEW.updated_at := NOW();
  ELSE
    NEW.updated_at := OLD.updated_at;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_reels_touch_updated_at ON public.reels;
CREATE TRIGGER trg_reels_touch_updated_at
  BEFORE UPDATE ON public.reels
  FOR EACH ROW EXECUTE FUNCTION public.reels_touch_updated_at();

-- like_count follows reel_likes. SECURITY DEFINER because the liker has no
-- write access to somebody else's reel row.
CREATE OR REPLACE FUNCTION public.reel_likes_sync_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.reels SET like_count = like_count + 1 WHERE id = NEW.reel_id;
    RETURN NEW;
  ELSE
    UPDATE public.reels SET like_count = GREATEST(like_count - 1, 0) WHERE id = OLD.reel_id;
    RETURN OLD;
  END IF;
END;
$$;

DROP TRIGGER IF EXISTS trg_reel_likes_sync_count ON public.reel_likes;
CREATE TRIGGER trg_reel_likes_sync_count
  AFTER INSERT OR DELETE ON public.reel_likes
  FOR EACH ROW EXECUTE FUNCTION public.reel_likes_sync_count();

-- =====================================================
-- 3. Row Level Security
-- =====================================================
ALTER TABLE public.reels          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reel_products  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reel_likes     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reel_views     ENABLE ROW LEVEL SECURITY;

-- reels: public ones to everyone, all of your own to you.
DROP POLICY IF EXISTS "Anyone can view public reels" ON public.reels;
CREATE POLICY "Anyone can view public reels"
  ON public.reels FOR SELECT TO anon, authenticated
  USING (
    auth.uid() = user_id
    OR (
      moderation_status = 'visible'
      AND NOT hidden_by_owner
      AND public.reel_has_live_item(id)
    )
  );

-- The seller's only direct write: their own hide switch. The column grant in
-- section 4 is what stops this policy from touching anything else.
DROP POLICY IF EXISTS "Owners can hide their reel" ON public.reels;
CREATE POLICY "Owners can hide their reel"
  ON public.reels FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Owners can delete their reel" ON public.reels;
CREATE POLICY "Owners can delete their reel"
  ON public.reels FOR DELETE TO authenticated
  USING (auth.uid() = user_id);
-- (No INSERT policy — create_reel() owns that.)

-- reel_products: readable exactly when its reel is (the subquery is subject to
-- the reels policy above). Writes belong to create_reel()/update_reel().
DROP POLICY IF EXISTS "Tagged items follow their reel" ON public.reel_products;
CREATE POLICY "Tagged items follow their reel"
  ON public.reel_products FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.reels r WHERE r.id = reel_id));

-- reel_likes: your own likes only. The public total lives in reels.like_count.
DROP POLICY IF EXISTS "Users can view their reel likes" ON public.reel_likes;
CREATE POLICY "Users can view their reel likes"
  ON public.reel_likes FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can like reels" ON public.reel_likes;
CREATE POLICY "Users can like reels"
  ON public.reel_likes FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can unlike reels" ON public.reel_likes;
CREATE POLICY "Users can unlike reels"
  ON public.reel_likes FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- reel_views: nobody reads or writes this directly. record_reel_view() only.
-- (RLS on with no policy = deny all.)

-- =====================================================
-- 4. Grants — note the column list on UPDATE
-- =====================================================
GRANT SELECT ON public.reels         TO anon, authenticated;
GRANT SELECT ON public.reel_products TO anon, authenticated;
GRANT DELETE ON public.reels         TO authenticated;
GRANT UPDATE (hidden_by_owner) ON public.reels TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.reel_likes TO authenticated;

-- =====================================================
-- 5. Shaping a reel for the app
-- =====================================================
-- Tagged items, in card order, with a computed availability so the player can
-- draw the Sold card (screen V3) and the owner's list can chip "In review".
CREATE OR REPLACE FUNCTION public.reel_products_json(p_reel_id UUID)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id',           p.id,
        'title',        p.title,
        'price',        p.price,
        'cover_image',  p.cover_image,
        'condition',    p.condition,
        'category',     p.category,
        'tap_count',    rp.tap_count,
        'availability', CASE
          WHEN p.status = 'out_of_stock' THEN 'sold'
          WHEN COALESCE(p.is_active, TRUE)
           AND COALESCE(p.verification_status, 'verified') = 'verified' THEN 'available'
          WHEN COALESCE(p.verification_status, 'verified') = 'pending' THEN 'in_review'
          ELSE 'unavailable'
        END
      )
      ORDER BY rp.position, rp.created_at
    ),
    '[]'::jsonb
  )
  FROM public.reel_products rp
  JOIN public.products p ON p.id = rp.product_id
  WHERE rp.reel_id = p_reel_id;
$$;

-- One reel as the app reads it. `state` is what the owner's banner keys off:
-- an admin hide and an admin removal both read as 'removed' (with the reason),
-- because to the seller they are the same event with the same remedy.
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
    'state',             CASE
                           WHEN r.moderation_status <> 'visible' THEN 'removed'
                           WHEN r.hidden_by_owner THEN 'hidden'
                           WHEN NOT public.reel_has_live_item(r.id) THEN 'in_review'
                           ELSE 'live'
                         END,
    'moderation_reason', CASE WHEN p_viewer = r.user_id THEN r.moderation_reason END,
    'author',            jsonb_build_object(
                           'id',       pr.id,
                           'name',     pr.name,
                           'username', pr.store_username,
                           'avatar',   pr.profile_image,
                           'district', pr.seller_data->>'district'
                         ),
    'products',          public.reel_products_json(r.id)
  )
  FROM public.profiles pr
  WHERE pr.id = r.user_id;
$$;

-- =====================================================
-- 6. Reading feeds — one function, five scopes
-- =====================================================
--   for_you   public reels, newest first — YOUR OWN INCLUDED. Listings hide
--             your own because you can't buy them; a reel you can watch, and
--             a closet with three reels shouldn't meet an empty feed.
--   following public reels from p_user_ids
--   user      one closet's public reels
--   mine      every reel you own, whatever its state, with `state` set
--   search    public reels whose caption or tagged item titles match p_query
--
-- Paging is a keyset cursor on (created_at, id): pass the last row's values
-- back as p_cursor_*. An offset would skip reels whenever a new one lands
-- mid-scroll, which on a live feed is constantly.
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

  -- 'mine' is the only scope that needs a session; the rest serve guests too.
  IF p_scope = 'mine' AND v_uid IS NULL THEN
    RETURN '[]'::JSONB;
  END IF;

  IF p_scope IN ('following', 'user') AND array_length(v_ids, 1) IS NULL THEN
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
      AND (p_scope NOT IN ('following', 'user') OR r.user_id = ANY (v_ids))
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

-- One reel by id — deep links, the details sheet, the owner's details screen.
-- Returns NULL when the reel is gone or not for this viewer, which is what
-- draws "This reel isn't available" (screen V6b). The owner additionally gets
-- unique_viewers, the number behind "2,140 views · 1,880 people".
CREATE OR REPLACE FUNCTION public.get_reel(p_reel_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid  UUID := auth.uid();
  v_reel public.reels;
  v_out  JSONB;
BEGIN
  SELECT * INTO v_reel FROM public.reels WHERE id = p_reel_id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  IF v_reel.user_id IS DISTINCT FROM v_uid
     AND NOT (
       v_reel.moderation_status = 'visible'
       AND NOT v_reel.hidden_by_owner
       AND public.reel_has_live_item(v_reel.id)
     )
  THEN
    RETURN NULL;
  END IF;

  v_out := public.reel_json(v_reel, v_uid);

  IF v_reel.user_id = v_uid THEN
    v_out := v_out || jsonb_build_object(
      'unique_viewers', (SELECT COUNT(DISTINCT viewer_id) FROM public.reel_views WHERE reel_id = p_reel_id)
    );
  END IF;

  RETURN v_out;
END;
$$;

-- =====================================================
-- 7. Writing — create, edit, and the two counters
-- =====================================================
-- The reel and its tags are written together: a reel with no tagged item has
-- nothing to sell, so it must never exist, not even for a moment.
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
    RAISE EXCEPTION 'Store accounts post reels from the Store Dashboard' USING ERRCODE = '42501';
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

-- Caption and tags only — the video is fixed once posted (screen O3).
-- Pass NULL for p_product_ids to leave the tags alone. Already-sold items may
-- stay tagged (they keep their taps and draw the Sold card), which is why this
-- check is looser than create_reel's.
CREATE OR REPLACE FUNCTION public.update_reel(
  p_reel_id     UUID,
  p_caption     TEXT   DEFAULT NULL,
  p_product_ids UUID[] DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid   UUID := auth.uid();
  v_owner UUID;
  v_ids   UUID[];
  v_count INTEGER;
  v_owned INTEGER;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to edit your reel' USING ERRCODE = '42501';
  END IF;

  SELECT user_id INTO v_owner FROM public.reels WHERE id = p_reel_id FOR UPDATE;
  IF v_owner IS NULL THEN
    RAISE EXCEPTION 'Reel not found' USING ERRCODE = 'P0002';
  END IF;
  IF v_owner <> v_uid THEN
    RAISE EXCEPTION 'This is not your reel' USING ERRCODE = '42501';
  END IF;

  IF p_caption IS NOT NULL THEN
    UPDATE public.reels SET caption = btrim(p_caption) WHERE id = p_reel_id;
  END IF;

  IF p_product_ids IS NOT NULL THEN
    SELECT array_agg(id ORDER BY ord) INTO v_ids
    FROM (
      SELECT DISTINCT ON (t.id) t.id, t.ord
      FROM unnest(p_product_ids) WITH ORDINALITY AS t(id, ord)
      ORDER BY t.id, t.ord
    ) s;

    v_count := COALESCE(array_length(v_ids, 1), 0);
    IF v_count < 1 OR v_count > 5 THEN
      RAISE EXCEPTION 'Tag 1 to 5 of your own listings' USING ERRCODE = '23514';
    END IF;

    SELECT COUNT(*) INTO v_owned
    FROM public.products
    WHERE id = ANY (v_ids) AND store_id = v_uid;

    IF v_owned <> v_count THEN
      RAISE EXCEPTION 'You can only tag your own listings' USING ERRCODE = '42501';
    END IF;

    DELETE FROM public.reel_products
    WHERE reel_id = p_reel_id AND product_id <> ALL (v_ids);

    INSERT INTO public.reel_products (reel_id, product_id, position)
    SELECT p_reel_id, t.id, (t.ord - 1)::SMALLINT
    FROM unnest(v_ids) WITH ORDINALITY AS t(id, ord)
    ON CONFLICT (reel_id, product_id) DO UPDATE SET position = EXCLUDED.position;
  END IF;

  RETURN public.get_reel(p_reel_id);
END;
$$;

-- A view is one signed-in viewer, once a day, and never the owner's own.
-- Guests are not counted at all: the call would be free to loop.
CREATE OR REPLACE FUNCTION public.record_reel_view(p_reel_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid   UUID := auth.uid();
  v_owner UUID;
BEGIN
  IF v_uid IS NULL THEN
    RETURN;
  END IF;

  SELECT user_id INTO v_owner FROM public.reels WHERE id = p_reel_id;
  IF v_owner IS NULL OR v_owner = v_uid THEN
    RETURN;
  END IF;

  INSERT INTO public.reel_views (reel_id, viewer_id)
  VALUES (p_reel_id, v_uid)
  ON CONFLICT DO NOTHING;

  IF FOUND THEN
    UPDATE public.reels SET view_count = view_count + 1 WHERE id = p_reel_id;
  END IF;
END;
$$;

-- "64 item taps", and the per-item split on the owner's details screen.
CREATE OR REPLACE FUNCTION public.record_reel_product_tap(p_reel_id UUID, p_product_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid   UUID := auth.uid();
  v_owner UUID;
BEGIN
  IF v_uid IS NULL THEN
    RETURN;
  END IF;

  SELECT user_id INTO v_owner FROM public.reels WHERE id = p_reel_id;
  IF v_owner IS NULL OR v_owner = v_uid THEN
    RETURN;
  END IF;

  UPDATE public.reel_products
  SET tap_count = tap_count + 1
  WHERE reel_id = p_reel_id AND product_id = p_product_id;

  IF FOUND THEN
    UPDATE public.reels SET product_tap_count = product_tap_count + 1 WHERE id = p_reel_id;
  END IF;
END;
$$;

-- =====================================================
-- 8. Function grants
-- =====================================================
REVOKE ALL ON FUNCTION public.reels_can_post(UUID)                     FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reel_has_live_item(UUID)                 FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reel_products_json(UUID)                 FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reel_json(public.reels, UUID)            FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_reels(TEXT, UUID[], TEXT, TIMESTAMPTZ, UUID, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_reel(UUID)                           FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_reel(TEXT, TEXT, TEXT, TEXT, INTEGER, UUID[], TEXT, INTEGER, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_reel(UUID, TEXT, UUID[])          FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_reel_view(UUID)                   FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_reel_product_tap(UUID, UUID)      FROM PUBLIC;

-- Guests watch, so the read paths are open to anon as well.
GRANT EXECUTE ON FUNCTION public.get_reels(TEXT, UUID[], TEXT, TIMESTAMPTZ, UUID, INTEGER) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_reel(UUID)                        TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reel_has_live_item(UUID)              TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reel_products_json(UUID)              TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reel_json(public.reels, UUID)         TO anon, authenticated;

-- Posting and counting need a session.
GRANT EXECUTE ON FUNCTION public.reels_can_post(UUID)                  TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_reel(TEXT, TEXT, TEXT, TEXT, INTEGER, UUID[], TEXT, INTEGER, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_reel(UUID, TEXT, UUID[])       TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_reel_view(UUID)                TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_reel_product_tap(UUID, UUID)   TO authenticated;

-- =====================================================
-- Verify (run these in the SQL Editor after applying):
--
-- 0. BEFORE running this file, confirm the two products columns this migration
--    leans on actually exist, and check what the live products policy says:
--      SELECT column_name FROM information_schema.columns
--       WHERE table_name = 'products'
--         AND column_name IN ('is_active','verification_status');
--      SELECT policyname, qual FROM pg_policies WHERE tablename = 'products';
--
-- 1. create_reel() refuses: somebody else's product, 0 ids, 6 ids, and any
--    call from a profile whose seller_type = 'store'.
-- 2. A posted reel with one 'pending' tagged item is returned by
--    get_reels('mine') with state 'in_review' and by get_reels('for_you')
--    NOT AT ALL. Verify that item, and it appears in both.
-- 3. Liking twice raises a primary key error; like then unlike leaves
--    like_count at 0, never -1.
-- 4. record_reel_view() as the reel's owner does nothing; as another user it
--    adds 1, and a second call the same day adds nothing.
-- 5. As the owner: UPDATE reels SET moderation_status = 'visible' is refused
--    (no column privilege), while SET hidden_by_owner = TRUE succeeds.
-- 6. A sold tagged item still comes back from get_reels with
--    availability = 'sold' for a signed-out caller — the Sold card's data.
-- 7. get_reel() on a hidden or removed reel returns NULL for everyone but its
--    owner.
-- =====================================================
