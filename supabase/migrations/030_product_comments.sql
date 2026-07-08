-- =====================================================
-- 030 — Product comments (with seller replies + moderation)
-- =====================================================
-- Adds a comment section to every product. Design decisions:
--   * Plain text comments (no ratings). Any signed-in user can post a top-level
--     comment; guests can read.
--   * The listing's SELLER can reply, one level deep only (parent_id -> a
--     top-level comment). Replies are seller-only, enforced in the DB.
--   * Moderation: a comment can be deleted by its author OR by the seller of the
--     product it belongs to.
--
-- user_id references public.profiles(id) (NOT auth.users) on purpose: it lets
-- PostgREST embed author:profiles!user_id(...) reliably in one query. profiles.id
-- IS auth.users.id, so auth.uid() checks in RLS are unaffected, and every
-- signed-in user has a profile row.
--
-- Idempotent: safe to re-run (IF NOT EXISTS / CREATE OR REPLACE / DROP ... IF EXISTS).
-- =====================================================

-- =====================================================
-- 1. Table + indexes
-- =====================================================
CREATE TABLE IF NOT EXISTS public.product_comments (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id)         ON DELETE CASCADE,
  user_id    UUID NOT NULL REFERENCES public.profiles(id)         ON DELETE CASCADE,
  parent_id  UUID          REFERENCES public.product_comments(id) ON DELETE CASCADE,
  body       TEXT NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_product_comments_product_id
  ON public.product_comments(product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_product_comments_user_id
  ON public.product_comments(user_id);
CREATE INDEX IF NOT EXISTS idx_product_comments_parent_id
  ON public.product_comments(parent_id);

-- =====================================================
-- 2. updated_at trigger (reuse the house helper; redeclared for self-containment)
-- =====================================================
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS set_product_comments_updated_at ON public.product_comments;
CREATE TRIGGER set_product_comments_updated_at
  BEFORE UPDATE ON public.product_comments
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- =====================================================
-- 3. Reply-rules trigger: replies are seller-only + one level deep
-- =====================================================
-- Only runs work when parent_id is set. Enforces:
--   (a) parent exists and is itself top-level (no reply-to-a-reply),
--   (b) parent belongs to the same product,
--   (c) the reply's author is the product's seller.
CREATE OR REPLACE FUNCTION public.validate_product_comment()
RETURNS TRIGGER AS $$
DECLARE
  v_parent_product UUID;
  v_parent_parent  UUID;
  v_seller         UUID;
BEGIN
  IF NEW.parent_id IS NOT NULL THEN
    SELECT product_id, parent_id
      INTO v_parent_product, v_parent_parent
      FROM public.product_comments
      WHERE id = NEW.parent_id;

    IF v_parent_product IS NULL THEN
      RAISE EXCEPTION 'Parent comment % not found', NEW.parent_id;
    END IF;
    IF v_parent_parent IS NOT NULL THEN
      RAISE EXCEPTION 'Replies can only be one level deep';
    END IF;
    IF v_parent_product <> NEW.product_id THEN
      RAISE EXCEPTION 'Reply must belong to the same product as its parent';
    END IF;

    SELECT store_id INTO v_seller FROM public.products WHERE id = NEW.product_id;
    IF NEW.user_id <> v_seller THEN
      RAISE EXCEPTION 'Only the seller can reply to comments';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS validate_product_comment_trigger ON public.product_comments;
CREATE TRIGGER validate_product_comment_trigger
  BEFORE INSERT ON public.product_comments
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_product_comment();

-- =====================================================
-- 4. Row Level Security
-- =====================================================
ALTER TABLE public.product_comments ENABLE ROW LEVEL SECURITY;

-- Public read (guests included).
DROP POLICY IF EXISTS "Anyone can view product comments" ON public.product_comments;
CREATE POLICY "Anyone can view product comments"
  ON public.product_comments FOR SELECT
  USING (true);

-- Post as yourself; the reply-rules trigger further restricts replies to sellers.
DROP POLICY IF EXISTS "Authenticated users can add comments" ON public.product_comments;
CREATE POLICY "Authenticated users can add comments"
  ON public.product_comments FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Delete: the author, or the seller of the product the comment is on.
DROP POLICY IF EXISTS "Author or seller can delete comments" ON public.product_comments;
CREATE POLICY "Author or seller can delete comments"
  ON public.product_comments FOR DELETE TO authenticated
  USING (
    auth.uid() = user_id
    OR auth.uid() = (SELECT store_id FROM public.products WHERE id = product_id)
  );
-- (No UPDATE policy in v1 — comments aren't editable. updated_at reserved for future.)

-- =====================================================
-- 5. Grants
-- =====================================================
GRANT SELECT ON public.product_comments TO anon, authenticated;
GRANT INSERT, DELETE ON public.product_comments TO authenticated;

-- =====================================================
-- Verify:
--   - Any authenticated user can insert a top-level comment (parent_id NULL).
--   - A non-seller inserting a reply (parent_id set) is rejected by the trigger.
--   - The seller can insert a one-level reply; a reply-to-a-reply is rejected.
--   - A comment is deletable by its author or the product's seller only.
--   - Guests (anon) can SELECT comments.
-- =====================================================
