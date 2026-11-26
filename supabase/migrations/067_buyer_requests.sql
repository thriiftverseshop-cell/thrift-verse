-- =====================================================
-- Buyer requests ("Can't find it? Request it")
-- =====================================================
-- A shopper who can't find a piece leaves a request (what, budget, how soon)
-- plus a WhatsApp number. Thriftverse reaches the buyer first, then goes and
-- finds a seller. Phase 1 stores and manages requests; nothing here is public.
--
-- Access model: RLS on with ZERO policies and no grants for anon/authenticated.
-- The only writers are the web server actions (service role) and the admin app
-- (service role). Contact details must never be readable from the browser.
--
-- Expiry: every request carries an expires_at set by the SERVER from the
-- urgency (see web/src/lib/buyer-requests.ts). Anything public must filter on
-- status = 'open' AND expires_at > now(); the cron only tidies the status.
-- =====================================================

CREATE TABLE IF NOT EXISTS public.buyer_requests (
  id                   UUID        DEFAULT gen_random_uuid() PRIMARY KEY,

  -- Short human-friendly reference shown to the buyer and the admin.
  public_code          TEXT        NOT NULL,
  -- Secret for the buyer's manage link (close / renew). Never shown to sellers.
  manage_token         TEXT        NOT NULL,

  -- What they want
  title                TEXT        NOT NULL CHECK (char_length(title) BETWEEN 3 AND 120),
  description          TEXT        NOT NULL CHECK (char_length(description) BETWEEN 10 AND 500),
  category             TEXT        NOT NULL CHECK (char_length(category) BETWEEN 1 AND 60),
  -- size / brand / colour / condition, whatever the buyer gave
  attributes           JSONB       NOT NULL DEFAULT '{}'::jsonb,
  image_urls           TEXT[]      NOT NULL DEFAULT '{}'
                         CHECK (cardinality(image_urls) <= 3),

  -- Budget (NPR, whole rupees)
  budget_min           INTEGER     CHECK (budget_min IS NULL OR budget_min >= 0),
  budget_max           INTEGER     CHECK (budget_max IS NULL OR budget_max > 0),
  open_to_offers       BOOLEAN     NOT NULL DEFAULT FALSE,

  -- How fast they want it
  urgency              TEXT        NOT NULL
                         CHECK (urgency IN ('asap','week','two_weeks','month','browsing')),
  expires_at           TIMESTAMPTZ NOT NULL,
  renew_count          SMALLINT    NOT NULL DEFAULT 0,
  reminder_sent_at     TIMESTAMPTZ,
  -- Set when the retention job has wiped the contact columns.
  anonymised_at        TIMESTAMPTZ,
  closed_at            TIMESTAMPTZ,

  -- Contact. PRIVATE: never exposed to sellers or the public board.
  buyer_name           TEXT        NOT NULL CHECK (char_length(buyer_name) BETWEEN 2 AND 100),
  whatsapp_phone       TEXT        NOT NULL CHECK (whatsapp_phone ~ '^\+977[0-9]{10}$'),
  email                TEXT        CHECK (email IS NULL OR char_length(email) <= 254),
  city                 TEXT        CHECK (city IS NULL OR char_length(city) <= 80),
  user_id              UUID        REFERENCES auth.users(id) ON DELETE SET NULL,
  consent_at           TIMESTAMPTZ NOT NULL,

  -- Lifecycle
  status               TEXT        NOT NULL DEFAULT 'open'
                         CHECK (status IN ('open','contacted','sourcing','matched','fulfilled','closed','expired','removed')),
  closed_reason        TEXT        CHECK (closed_reason IS NULL OR char_length(closed_reason) <= 200),

  -- Ops
  admin_notes          TEXT,
  reviewed_at          TIMESTAMPTZ,
  reviewed_by          TEXT,
  bad_contact          BOOLEAN     NOT NULL DEFAULT FALSE,
  spam_flags           TEXT[]      NOT NULL DEFAULT '{}',
  source               TEXT        CHECK (source IS NULL OR char_length(source) <= 200),
  search_query         TEXT        CHECK (search_query IS NULL OR char_length(search_query) <= 200),

  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT buyer_requests_public_code_key UNIQUE (public_code),
  CONSTRAINT buyer_requests_manage_token_key UNIQUE (manage_token),
  CONSTRAINT buyer_requests_budget_order CHECK (
    budget_min IS NULL OR budget_max IS NULL OR budget_max >= budget_min
  ),
  -- A budget is required unless the buyer is open to offers.
  CONSTRAINT buyer_requests_budget_required CHECK (
    open_to_offers OR budget_max IS NOT NULL
  )
);

CREATE INDEX IF NOT EXISTS idx_buyer_requests_live
  ON public.buyer_requests (expires_at)
  WHERE status IN ('open','contacted','sourcing','matched');

CREATE INDEX IF NOT EXISTS idx_buyer_requests_created_at
  ON public.buyer_requests (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_buyer_requests_phone
  ON public.buyer_requests (whatsapp_phone);

CREATE INDEX IF NOT EXISTS idx_buyer_requests_category
  ON public.buyer_requests (category);

-- handle_updated_at() is shared with other tables; re-declared identically so
-- this file runs standalone. Do NOT drop it when tearing this table down.
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_updated_at ON public.buyer_requests;
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.buyer_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.buyer_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.buyer_requests FROM anon, authenticated;

COMMENT ON TABLE public.buyer_requests IS
  'Shopper requests for items they could not find. Contact columns are private; only service-role code reads this table.';
COMMENT ON COLUMN public.buyer_requests.expires_at IS
  'Set by the server from urgency. Public views must filter expires_at > now().';
COMMENT ON COLUMN public.buyer_requests.manage_token IS
  'Secret in the buyer''s manage link (close/renew). Treat like a password.';

-- =====================================================
-- Optional reference photos
-- =====================================================
-- Public bucket (URLs are unguessable and shown only to admins in Phase 1),
-- images only, 5MB cap. Anyone may upload because the form is public; nothing
-- else (read of the table, delete, update) is granted.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('request-photos', 'request-photos', TRUE, 5242880,
        ARRAY['image/jpeg','image/png','image/webp','image/heic','image/heif'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "request_photos_insert" ON storage.objects;
CREATE POLICY "request_photos_insert" ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id = 'request-photos');

DROP POLICY IF EXISTS "request_photos_read" ON storage.objects;
CREATE POLICY "request_photos_read" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'request-photos');

NOTIFY pgrst, 'reload schema';

-- =====================================================
-- Retention (see plan): 90 days after a request closes or expires, the
-- contact columns are anonymised by /api/cron/buyer-requests. No SQL needed.
-- =====================================================
-- ROLLBACK:
-- DROP TABLE IF EXISTS public.buyer_requests CASCADE;
-- DELETE FROM storage.buckets WHERE id = 'request-photos';
