-- =====================================================
-- 039 — Strict CHECK on orders.payment_method
-- =====================================================
-- Migration 037 canonicalized the buyer-checkout values (COD / eSewa / FonePay)
-- via a BEFORE-write trigger but left the column free-text, so a stray value
-- could still be stored. This locks the column to the full set of values that
-- code actually writes:
--
--   COD                    buyer COD + coin orders (paid_with_thriftcoin = true)
--   eSewa                  eSewa gateway
--   FonePay                FonePay gateway
--   Online                 seller-manual order
--   Manual/Cash Received   seller-manual order
--   NULL                   still allowed (legacy / not-yet-set)
--
-- NOTE: 'thriftcoin' is NOT a value here — coin orders store 'COD' with the
-- paid_with_thriftcoin flag. See lib/payment-method.ts (the code source of
-- truth). Enforced as a CHECK (not a native enum) so it stays easy to evolve
-- and composes with the 037 normalization trigger. Safe to run multiple times.

-- =====================================================
-- 1. Extend the 037 normalization trigger to fold case/space variants of the
--    seller-manual values too, so the CHECK never trips on a spelling variant.
-- =====================================================
CREATE OR REPLACE FUNCTION public.normalize_order_payment_method()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.payment_method IS NOT NULL THEN
    CASE
      WHEN lower(btrim(NEW.payment_method)) IN ('cod', 'cash on delivery')
        THEN NEW.payment_method := 'COD';
      WHEN lower(btrim(NEW.payment_method)) = 'esewa'
        THEN NEW.payment_method := 'eSewa';
      WHEN lower(btrim(NEW.payment_method)) = 'fonepay'
        THEN NEW.payment_method := 'FonePay';
      WHEN lower(btrim(NEW.payment_method)) = 'online'
        THEN NEW.payment_method := 'Online';
      WHEN lower(btrim(NEW.payment_method)) IN ('manual/cash received', 'manual', 'cash received')
        THEN NEW.payment_method := 'Manual/Cash Received';
      ELSE
        NULL; -- unknown values pass through and are then rejected by the CHECK
    END CASE;
  END IF;
  RETURN NEW;
END;
$$;

-- =====================================================
-- 2. Backfill existing rows so the constraint validates cleanly.
-- =====================================================
UPDATE public.orders SET payment_method = 'COD'
 WHERE lower(btrim(payment_method)) IN ('cod', 'cash on delivery')
   AND payment_method <> 'COD';

UPDATE public.orders SET payment_method = 'eSewa'
 WHERE lower(btrim(payment_method)) = 'esewa'
   AND payment_method <> 'eSewa';

UPDATE public.orders SET payment_method = 'FonePay'
 WHERE lower(btrim(payment_method)) = 'fonepay'
   AND payment_method <> 'FonePay';

UPDATE public.orders SET payment_method = 'Online'
 WHERE lower(btrim(payment_method)) = 'online'
   AND payment_method <> 'Online';

UPDATE public.orders SET payment_method = 'Manual/Cash Received'
 WHERE lower(btrim(payment_method)) IN ('manual/cash received', 'manual', 'cash received')
   AND payment_method <> 'Manual/Cash Received';

-- =====================================================
-- 3. Add the CHECK constraint.
-- =====================================================
-- If this fails, a legacy row holds a value outside the set above — inspect
-- with:  SELECT DISTINCT payment_method FROM public.orders
--          WHERE payment_method IS NOT NULL
--            AND payment_method NOT IN
--            ('COD','eSewa','FonePay','Online','Manual/Cash Received');
-- and add a backfill line for it, then re-run.
ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_payment_method_check;

ALTER TABLE public.orders
  ADD CONSTRAINT orders_payment_method_check
  CHECK (
    payment_method IS NULL
    OR payment_method IN ('COD', 'eSewa', 'FonePay', 'Online', 'Manual/Cash Received')
  );

-- =====================================================
-- Verify:
--   - SELECT DISTINCT payment_method FROM orders;  -- only the 5 values / NULL
--   - INSERT ... payment_method = 'cod'    -> stored 'COD'   (trigger)
--   - INSERT ... payment_method = 'online' -> stored 'Online' (trigger)
--   - INSERT ... payment_method = 'PayPal' -> rejected by orders_payment_method_check
-- =====================================================
