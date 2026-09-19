-- =====================================================
-- 045 — Reel comments and reports (Flow 04 C1–C4, C6)
-- =====================================================
-- Comments ship with reels on purpose: a marketplace without questions is a
-- marketplace without trust (Flow 01, note 4). Questions about fit, flaws and
-- availability are exactly what blocks a resale purchase.
--
-- Design notes:
--   * Shaped like product_comments (030): buyer questions at the top level,
--     ONE reply deep, and only the reel's owner may reply. A buyer can tell
--     the owner's word from a bystander's guess, which is the whole point.
--   * reels.comment_count is maintained by trigger, like like_count in 044 —
--     the client never writes a counter.
--   * The notification trigger copies 031: the seller hears about a question
--     on their reel, with a href straight to it.
--   * Reports are rows, not emails (C3/C6). One per person per reel, the five
--     reasons the sheet offers, and nothing about who reported is ever exposed
--     to the reel's owner — the admin app reads them with the service role.
--
-- Requires: 044_reels.sql.
-- Idempotent: safe to re-run.
-- =====================================================

-- =====================================================
-- 1. Comments table + indexes
-- =====================================================
CREATE TABLE IF NOT EXISTS public.reel_comments (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reel_id    UUID NOT NULL REFERENCES public.reels(id)          ON DELETE CASCADE,
  user_id    UUID NOT NULL REFERENCES public.profiles(id)       ON DELETE CASCADE,
  parent_id  UUID          REFERENCES public.reel_comments(id)  ON DELETE CASCADE,
  body       TEXT NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reel_comments_reel_id
  ON public.reel_comments(reel_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reel_comments_user_id
  ON public.reel_comments(user_id);
CREATE INDEX IF NOT EXISTS idx_reel_comments_parent_id
  ON public.reel_comments(parent_id);

-- The house updated_at helper (declared in 030; redeclared so this file can
-- run on its own).
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS set_reel_comments_updated_at ON public.reel_comments;
CREATE TRIGGER set_reel_comments_updated_at
  BEFORE UPDATE ON public.reel_comments
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- =====================================================
-- 2. Reply rules: one level deep, and only the reel's owner answers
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
    RAISE EXCEPTION 'Only the closet that posted the reel can reply' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_reel_comment ON public.reel_comments;
CREATE TRIGGER trg_validate_reel_comment
  BEFORE INSERT OR UPDATE ON public.reel_comments
  FOR EACH ROW EXECUTE FUNCTION public.validate_reel_comment();

-- =====================================================
-- 3. reels.comment_count follows the table
-- =====================================================
CREATE OR REPLACE FUNCTION public.reel_comments_sync_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.reels SET comment_count = comment_count + 1 WHERE id = NEW.reel_id;
    RETURN NEW;
  ELSE
    UPDATE public.reels SET comment_count = GREATEST(comment_count - 1, 0) WHERE id = OLD.reel_id;
    RETURN OLD;
  END IF;
END;
$$;

DROP TRIGGER IF EXISTS trg_reel_comments_sync_count ON public.reel_comments;
CREATE TRIGGER trg_reel_comments_sync_count
  AFTER INSERT OR DELETE ON public.reel_comments
  FOR EACH ROW EXECUTE FUNCTION public.reel_comments_sync_count();

-- =====================================================
-- 4. Notify the closet about a question on their reel (copies 031)
-- =====================================================
CREATE OR REPLACE FUNCTION public.notify_reel_comment()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner  UUID;
  v_asker  TEXT;
BEGIN
  -- Only top-level questions notify: the owner's own reply doesn't ping them.
  IF NEW.parent_id IS NOT NULL THEN
    RETURN NEW;
  END IF;

  SELECT user_id INTO v_owner FROM public.reels WHERE id = NEW.reel_id;
  IF v_owner IS NULL OR v_owner = NEW.user_id THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE('@' || store_username, name, 'Someone') INTO v_asker
  FROM public.profiles WHERE id = NEW.user_id;

  INSERT INTO public.notifications (user_id, type, title, body, data)
  VALUES (
    v_owner,
    'reel_comment_added',
    v_asker || ' asked about your reel',
    left(btrim(NEW.body), 120),
    jsonb_build_object('href', '/reel/' || NEW.reel_id, 'reel_id', NEW.reel_id, 'comment_id', NEW.id)
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_reel_comment ON public.reel_comments;
CREATE TRIGGER trg_notify_reel_comment
  AFTER INSERT ON public.reel_comments
  FOR EACH ROW EXECUTE FUNCTION public.notify_reel_comment();

-- =====================================================
-- 5. Reports — the rows behind the admin queue
-- =====================================================
CREATE TABLE IF NOT EXISTS public.reel_reports (
  reel_id     UUID NOT NULL REFERENCES public.reels(id)    ON DELETE CASCADE,
  reporter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason      TEXT NOT NULL CHECK (reason IN (
                'not_the_item', 'counterfeit', 'offensive', 'not_theirs', 'spam'
              )),
  note        TEXT CHECK (note IS NULL OR char_length(note) <= 500),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (reel_id, reporter_id)
);

CREATE INDEX IF NOT EXISTS idx_reel_reports_reel ON public.reel_reports(reel_id);

-- =====================================================
-- 6. Row Level Security
-- =====================================================
ALTER TABLE public.reel_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reel_reports  ENABLE ROW LEVEL SECURITY;

-- Comments are public on any reel you can see; the reels policy from 044 does
-- that work, so this just asks it.
DROP POLICY IF EXISTS "Comments follow their reel" ON public.reel_comments;
CREATE POLICY "Comments follow their reel"
  ON public.reel_comments FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.reels r WHERE r.id = reel_id));

DROP POLICY IF EXISTS "Users can comment on reels" ON public.reel_comments;
CREATE POLICY "Users can comment on reels"
  ON public.reel_comments FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- The author or the reel's owner can delete — the owner moderates their own
-- reel, exactly as a seller moderates their product's comments.
DROP POLICY IF EXISTS "Author or closet can delete a comment" ON public.reel_comments;
CREATE POLICY "Author or closet can delete a comment"
  ON public.reel_comments FOR DELETE TO authenticated
  USING (
    auth.uid() = user_id
    OR EXISTS (SELECT 1 FROM public.reels r WHERE r.id = reel_id AND r.user_id = auth.uid())
  );
-- (No UPDATE policy — an edited question would make the answer a lie.)

-- Reports are write-only for everyone but us. The reporter can see their own
-- row (so the app knows it was sent); nobody else can, least of all the seller.
DROP POLICY IF EXISTS "Reporters can see their own report" ON public.reel_reports;
CREATE POLICY "Reporters can see their own report"
  ON public.reel_reports FOR SELECT TO authenticated
  USING (auth.uid() = reporter_id);

DROP POLICY IF EXISTS "Users can report a reel" ON public.reel_reports;
CREATE POLICY "Users can report a reel"
  ON public.reel_reports FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = reporter_id);

-- =====================================================
-- 7. Grants
-- =====================================================
GRANT SELECT ON public.reel_comments TO anon, authenticated;
GRANT INSERT, DELETE ON public.reel_comments TO authenticated;
GRANT SELECT, INSERT ON public.reel_reports TO authenticated;

-- =====================================================
-- 8. Reading a thread
-- =====================================================
-- Questions newest first, each with its author and the owner's reply nested —
-- the shape the comments sheet renders (C1).
CREATE OR REPLACE FUNCTION public.get_reel_comments(
  p_reel_id UUID,
  p_limit   INTEGER DEFAULT 30,
  p_offset  INTEGER DEFAULT 0
)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH roots AS (
    SELECT c.*
    FROM public.reel_comments c
    WHERE c.reel_id = p_reel_id AND c.parent_id IS NULL
    ORDER BY c.created_at DESC
    LIMIT LEAST(GREATEST(COALESCE(p_limit, 30), 1), 100)
    OFFSET GREATEST(COALESCE(p_offset, 0), 0)
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id',         r.id,
        'body',       r.body,
        'created_at', r.created_at,
        'author',     jsonb_build_object(
                        'id',       ra.id,
                        'name',     ra.name,
                        'username', ra.store_username,
                        'avatar',   ra.profile_image
                      ),
        'is_mine',    r.user_id = auth.uid(),
        'replies',    (
          SELECT COALESCE(
            jsonb_agg(
              jsonb_build_object(
                'id',         p.id,
                'body',       p.body,
                'created_at', p.created_at,
                'author',     jsonb_build_object(
                                'id',       pa.id,
                                'name',     pa.name,
                                'username', pa.store_username,
                                'avatar',   pa.profile_image
                              ),
                'is_mine',    p.user_id = auth.uid()
              )
              ORDER BY p.created_at
            ),
            '[]'::jsonb
          )
          FROM public.reel_comments p
          JOIN public.profiles pa ON pa.id = p.user_id
          WHERE p.parent_id = r.id
        )
      )
      ORDER BY r.created_at DESC
    ),
    '[]'::jsonb
  )
  FROM roots r
  JOIN public.profiles ra ON ra.id = r.user_id;
$$;

REVOKE ALL ON FUNCTION public.get_reel_comments(UUID, INTEGER, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_reel_comments(UUID, INTEGER, INTEGER) TO anon, authenticated;

-- =====================================================
-- Verify:
--   1. A reply from anyone but the reel's owner is refused; so is a reply to a
--      reply, and a reply pointing at another reel's comment.
--   2. Posting a question bumps reels.comment_count and inserts one
--      notification for the closet — and the owner's own comment inserts none.
--   3. Deleting a comment lowers comment_count and never below 0.
--   4. A second report from the same person on the same reel fails on the
--      primary key; a report from someone else succeeds.
--   5. As a signed-in user: SELECT on reel_reports returns only your own rows.
--   6. get_reel_comments() returns questions newest first with replies nested
--      oldest first, and works for a signed-out caller.
-- =====================================================

-- =====================================================
-- 9. "Your reel is now live" (C4)
-- =====================================================
-- A reel whose only tagged item was pending goes live the moment that item is
-- verified — which happens in the admin app, nowhere near the seller. Without
-- this they'd have to keep checking. Fires once per reel, only for reels that
-- are otherwise showable.
CREATE OR REPLACE FUNCTION public.notify_reels_live_on_product_verified()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reel RECORD;
BEGIN
  IF COALESCE(NEW.verification_status, 'verified') <> 'verified'
     OR COALESCE(OLD.verification_status, 'verified') = 'verified'
     OR NOT COALESCE(NEW.is_active, TRUE)
  THEN
    RETURN NEW;
  END IF;

  FOR v_reel IN
    SELECT r.id, r.user_id
    FROM public.reels r
    JOIN public.reel_products rp ON rp.reel_id = r.id
    WHERE rp.product_id = NEW.id
      AND r.moderation_status = 'visible'
      AND NOT r.hidden_by_owner
  LOOP
    INSERT INTO public.notifications (user_id, type, title, body, data)
    VALUES (
      v_reel.user_id,
      'reel_live',
      'Your reel is now live',
      NEW.title || ' was approved, so your reel is in the feeds.',
      jsonb_build_object('href', '/reel/' || v_reel.id, 'reel_id', v_reel.id, 'product_id', NEW.id)
    );
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_reels_live ON public.products;
CREATE TRIGGER trg_notify_reels_live
  AFTER UPDATE OF verification_status, is_active ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.notify_reels_live_on_product_verified();

-- =====================================================
-- Verify (section 9):
--   Tag a pending listing in a reel, then approve the listing: the closet gets
--   one 'reel_live' notification per affected reel, and approving an already
--   verified listing sends none.
-- =====================================================
