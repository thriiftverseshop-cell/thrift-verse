-- =====================================================
-- 056 — WhatsApp messages (admin direct messaging)
-- =====================================================
-- Log of every WhatsApp Cloud API message the admin dashboard sends, and of
-- every message users send back. Written only by the admin app:
--   * outbound rows by the sendWhatsApp* server actions (actions/whatsapp.ts)
--   * inbound rows and status updates by /api/whatsapp/webhook
--
-- A conversation is keyed by wa_id (country code + number, no '+', e.g.
-- 9779812345678), not by user: that is what Meta sends on inbound webhooks,
-- and a reply can arrive from a number no profile holds.
--
-- Idempotent and safe to re-run.
-- =====================================================

CREATE TABLE IF NOT EXISTS public.whatsapp_messages (
  id               UUID        DEFAULT gen_random_uuid() PRIMARY KEY,

  -- Meta's message id. NULL only for an outbound send Meta rejected outright.
  -- UNIQUE so webhook retries (Meta re-delivers for up to 7 days) dedupe.
  wamid            TEXT        UNIQUE,

  wa_id            TEXT        NOT NULL CHECK (wa_id ~ '^[0-9]{8,15}$'),
  direction        TEXT        NOT NULL CHECK (direction IN ('outbound', 'inbound')),

  -- Meta's message type: text, template, image, audio, button, ...
  type             TEXT        NOT NULL,
  -- Text body, or the rendered template / media caption, for display.
  body             TEXT,
  template_name    TEXT,

  -- Outbound: sent -> delivered -> read, or failed. Inbound: received.
  status           TEXT        NOT NULL
                     CHECK (status IN ('sent', 'delivered', 'read', 'failed', 'received')),
  error_code       INTEGER,
  error_message    TEXT,

  -- Outbound only: the profile messaged and the admin who sent it.
  user_id          UUID        REFERENCES public.profiles(id) ON DELETE SET NULL,
  sent_by          UUID        REFERENCES auth.users(id) ON DELETE SET NULL,

  -- Raw inbound message object, for types the dashboard doesn't render.
  payload          JSONB,

  -- When Meta says it happened (inbound timestamp / send time), which is what
  -- the 24-hour customer service window is measured from.
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status_updated_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_thread
  ON public.whatsapp_messages (wa_id, created_at DESC);

-- Service role only: anon and authenticated get nothing.
ALTER TABLE public.whatsapp_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.whatsapp_messages FROM anon, authenticated;
