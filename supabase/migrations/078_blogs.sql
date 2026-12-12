-- =====================================================
-- 078 — Blogs (the Thriftverse journal) in the database
-- =====================================================
-- Until now every guide lived in the website's code (web/src/data/blogs.ts),
-- so a new post or a typo fix meant a deploy. The posts move into a table the
-- website (and later the app and admin) read; 079 copies the 10 existing posts
-- in.
--
-- What it does:
--   1. public.blogs — one row per post. The body keeps the shape the website
--      already renders: intro, numbered steps (JSONB array of
--      { title, description, tip?, highlight?, alternative?, labelUrl?,
--      link?: { href, label }, table?: { caption, columns[], rows[][] } }),
--      conclusion and FAQs (JSONB array of { question, answer }).
--      Every post has a cover image slot (cover_image_url + cover_image_alt);
--      until one is uploaded the website shows the cover emoji on a tint.
--   2. Read rule: anyone (anon + signed in) reads PUBLISHED posts whose
--      published_at has passed — drafts and scheduled posts stay hidden.
--      Writes: service role only (admin), so no insert/update/delete grants.
--
-- Covers: the admin Blogs editor uploads them to S3 (CloudFront, folder
-- "blogs" of the get-upload-url function) like every other admin image and
-- stores the https URL in cover_image_url.
--
-- Safe to run twice. NOT applied — the user applies it, then 079.
-- Every statement stands alone (no temp tables or session settings), so the
-- Supabase SQL editor can run it however it splits the script.
-- =====================================================

-- ---------------------------------------------------
-- 1. The table
-- ---------------------------------------------------
CREATE TABLE IF NOT EXISTS public.blogs (
  id                 UUID        DEFAULT gen_random_uuid() PRIMARY KEY,

  -- /blogs/<slug>: lowercase words joined by single hyphens.
  slug               TEXT        NOT NULL UNIQUE
                       CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) <= 120),
  title              TEXT        NOT NULL CHECK (char_length(title) BETWEEN 3 AND 200),
  -- Shorter title for search results when the headline runs past ~60 characters.
  meta_title         TEXT        CHECK (meta_title IS NULL OR char_length(meta_title) BETWEEN 3 AND 80),
  excerpt            TEXT        NOT NULL CHECK (char_length(excerpt) BETWEEN 10 AND 400),
  -- e.g. 'Buyer Guide', 'Seller Guide', 'Pricing'. The home page's
  -- "Learn to thrift" shows the newest Buyer Guides.
  category           TEXT        NOT NULL CHECK (char_length(category) BETWEEN 2 AND 40),
  author             TEXT        NOT NULL DEFAULT 'Thriftverse Team'
                       CHECK (char_length(author) BETWEEN 2 AND 80),
  read_minutes       SMALLINT    NOT NULL CHECK (read_minutes BETWEEN 1 AND 120),

  -- Cover. The image is the cover; the emoji stands in until one is uploaded.
  cover_image_url    TEXT        CHECK (cover_image_url IS NULL OR cover_image_url ~ '^https://'),
  cover_image_alt    TEXT        CHECK (cover_image_alt IS NULL OR char_length(cover_image_alt) <= 200),
  cover_emoji        TEXT        CHECK (cover_emoji IS NULL OR char_length(cover_emoji) <= 16),

  -- Body
  intro              TEXT        NOT NULL CHECK (char_length(intro) >= 10),
  steps              JSONB       NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(steps) = 'array'),
  conclusion         TEXT        NOT NULL CHECK (char_length(conclusion) >= 10),
  faqs               JSONB       NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(faqs) = 'array'),

  -- Publishing. A published post needs a publish date; a future date keeps
  -- it hidden until then.
  status             TEXT        NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  published_at       TIMESTAMPTZ,
  -- Last substantive edit, shown to search engines as dateModified. Not
  -- updated_at: fixing a comma shouldn't claim the article was rewritten.
  content_updated_at TIMESTAMPTZ,

  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT blogs_published_needs_date CHECK (status <> 'published' OR published_at IS NOT NULL)
);

-- The journal list and the home page read newest published first.
CREATE INDEX IF NOT EXISTS idx_blogs_published
  ON public.blogs (published_at DESC)
  WHERE status = 'published';

CREATE INDEX IF NOT EXISTS idx_blogs_category_published
  ON public.blogs (category, published_at DESC)
  WHERE status = 'published';

-- handle_updated_at() is shared with other tables; re-declared identically so
-- this migration doesn't depend on which earlier one created it.
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_updated_at ON public.blogs;
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.blogs
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- ---------------------------------------------------
-- 2. Who can read it
-- ---------------------------------------------------
ALTER TABLE public.blogs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.blogs FROM anon, authenticated;
GRANT SELECT ON public.blogs TO anon, authenticated;

DROP POLICY IF EXISTS "blogs_read_published" ON public.blogs;
CREATE POLICY "blogs_read_published" ON public.blogs
  FOR SELECT TO anon, authenticated
  USING (status = 'published' AND published_at <= now());

COMMENT ON TABLE public.blogs IS
  'The Thriftverse journal. Anyone reads published posts; only the service role writes.';
COMMENT ON COLUMN public.blogs.steps IS
  'JSONB array of { title, description, tip?, highlight?, alternative?, labelUrl?, link?: {href,label}, table?: {caption, columns[], rows[][]} }. description: paragraphs split by a blank line; a paragraph starting with • is a bullet list, one item per line.';
COMMENT ON COLUMN public.blogs.cover_image_url IS
  'Public https URL of the cover (S3/CloudFront, uploaded by admin). NULL shows cover_emoji on a tint.';

NOTIFY pgrst, 'reload schema';

-- =====================================================
-- Undo (run by hand only):
--   DROP TABLE IF EXISTS public.blogs;
-- =====================================================
