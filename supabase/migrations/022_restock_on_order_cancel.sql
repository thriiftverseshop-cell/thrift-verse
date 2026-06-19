-- Restore product stock when an order is cancelled or refunded/returned.
--
-- Why: order creation decrements products.availability_count and (via the
-- web/eSewa path's decrementProductAvailability) flips products.status to
-- 'out_of_stock' once it hits 0. Cancellation, however, only updates the
-- order's status — it never returns the stock. Orders can be cancelled from
-- several clients (admin panel updateOrder, mobile NCM sync, mobile
-- updateOrderStatus), so a single trigger on `orders` is the only place that
-- fixes every path without duplicating logic. Mirrors the SECURITY DEFINER
-- server-side pattern used by create_buyer_cod_order (migration 010).
--
-- Scope: restock on a transition INTO 'cancelled' OR 'refunded'. NCM "Returned"
-- maps to 'refunded' (the parcel physically comes back, so the item is sellable
-- again). The OLD.status guard makes this idempotent: editing an already
-- cancelled/refunded order never restocks twice.
--
-- Handles both order shapes:
--   * single-product order  -> orders.product_id + orders.quantity
--   * multi-product order    -> orders.product_id IS NULL, rows in order_items

CREATE OR REPLACE FUNCTION public.restock_products_on_order_cancel()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.product_id IS NOT NULL THEN
    -- Single-product order: add this order's quantity back to the product.
    UPDATE products
       SET availability_count = COALESCE(availability_count, 0) + NEW.quantity,
           status = 'available',
           updated_at = now()
     WHERE id = NEW.product_id;
  ELSE
    -- Multi-product order: restock each line item.
    UPDATE products p
       SET availability_count = COALESCE(p.availability_count, 0) + oi.qty,
           status = 'available',
           updated_at = now()
      FROM (
        SELECT product_id, SUM(quantity) AS qty
          FROM order_items
         WHERE order_id = NEW.id
         GROUP BY product_id
      ) oi
     WHERE p.id = oi.product_id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_restock_on_order_cancel ON public.orders;

CREATE TRIGGER trg_restock_on_order_cancel
  AFTER UPDATE OF status ON public.orders
  FOR EACH ROW
  WHEN (
    NEW.status IN ('cancelled', 'refunded')
    AND OLD.status IS DISTINCT FROM NEW.status
    AND OLD.status NOT IN ('cancelled', 'refunded')
  )
  EXECUTE FUNCTION public.restock_products_on_order_cancel();
