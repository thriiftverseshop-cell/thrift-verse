-- =====================================================
-- Buyer requests, Phase 2b: alert sellers when a request reaches the board
-- =====================================================
-- When an admin first approves a request for the seller board, the admin app
-- notifies sellers who currently sell in that category (an in-app notification
-- of type 'buyer_request' plus a push). These columns make that happen ONCE per
-- request: re-approving after a hide never alerts anyone a second time.
--
-- Requires 067 and 068. No new tables; written only by the admin server
-- action (service role).
-- =====================================================

ALTER TABLE public.buyer_requests
  ADD COLUMN IF NOT EXISTS sellers_notified_at    TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS sellers_notified_count INTEGER;

COMMENT ON COLUMN public.buyer_requests.sellers_notified_at IS
  'When sellers were first alerted that this request is on the board. Null = not yet; set once, never cleared.';

NOTIFY pgrst, 'reload schema';

-- ROLLBACK:
--   ALTER TABLE public.buyer_requests
--     DROP COLUMN sellers_notified_at, DROP COLUMN sellers_notified_count;
--   DELETE FROM public.notifications WHERE type = 'buyer_request';
