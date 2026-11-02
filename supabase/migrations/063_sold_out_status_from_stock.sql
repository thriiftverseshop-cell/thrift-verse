-- =====================================================
-- Products: status follows stock
-- =====================================================
-- An order took the last unit (availability_count 1 → 0) but the product
-- stayed 'available' in Admin (user, 2026-10-31). Every order RPC (010, 019,
-- 035, 042) and the mobile manual order only decrement availability_count;
-- only the web eSewa path also flips status. The auto_update_product_status
-- trigger in create-products-table.sql was never live.
--
--   1. sync_product_status_with_stock() — BEFORE trigger on products: no
--      stock means 'out_of_stock'; stock coming back on a sold-out row that
--      didn't change its status means 'available'. One rule for every path.
--   2. Backfill rows already at 0 stock but still 'available'.
--   3. Buyers can still see products they ordered. products RLS hides
--      out_of_stock rows from everyone but the owner (see 044), and a
--      single-product order has no order_items rows, so without this My
--      Orders would lose the title and thumbnail the moment the item sells.
--
-- Idempotent and safe to re-run.
-- =====================================================

-- =====================================================
-- 1. Status follows stock
-- =====================================================
CREATE OR REPLACE FUNCTION public.sync_product_status_with_stock()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF coalesce(NEW.availability_count, 0) <= 0 THEN
    NEW.status := 'out_of_stock';
  ELSIF TG_OP = 'UPDATE'
        AND coalesce(OLD.availability_count, 0) <= 0
        AND OLD.status = 'out_of_stock'
        AND NEW.status = 'out_of_stock' THEN
    -- Restocked without saying so (e.g. an edit that only raised the count).
    -- An admin pulling an in-stock item (count > 0) is left alone.
    NEW.status := 'available';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS auto_update_product_status ON public.products;
DROP TRIGGER IF EXISTS trg_sync_product_status_with_stock ON public.products;
CREATE TRIGGER trg_sync_product_status_with_stock
  BEFORE INSERT OR UPDATE OF availability_count ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_product_status_with_stock();

-- =====================================================
-- 2. Backfill
-- =====================================================
UPDATE public.products
   SET status = 'out_of_stock',
       updated_at = now()
 WHERE coalesce(availability_count, 0) <= 0
   AND status <> 'out_of_stock';

-- =====================================================
-- 3. Buyers see what they ordered
-- =====================================================
-- SECURITY DEFINER so the orders lookup skips orders RLS (no policy
-- recursion), and set-returning so the policy runs it once per query
-- instead of once per product row.
CREATE OR REPLACE FUNCTION public.my_ordered_product_ids()
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH me AS (
    SELECT nullif(lower(coalesce(auth.jwt() ->> 'email', '')), '') AS email
  ), mine AS (
    SELECT o.id, o.product_id
      FROM orders o, me
     WHERE lower(o.buyer_email) = me.email
  )
  SELECT product_id FROM mine WHERE product_id IS NOT NULL
  UNION
  SELECT oi.product_id
    FROM order_items oi
    JOIN mine ON mine.id = oi.order_id
   WHERE oi.product_id IS NOT NULL;
$$;

REVOKE ALL ON FUNCTION public.my_ordered_product_ids() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_ordered_product_ids() TO authenticated;

DROP POLICY IF EXISTS "Buyers can view products they ordered" ON public.products;
CREATE POLICY "Buyers can view products they ordered"
  ON public.products
  FOR SELECT
  TO authenticated
  USING (id IN (SELECT public.my_ordered_product_ids()));

-- =====================================================
-- Verify
-- =====================================================
-- Should return no rows:
--   SELECT id, title FROM products
--    WHERE coalesce(availability_count, 0) <= 0 AND status <> 'out_of_stock';
