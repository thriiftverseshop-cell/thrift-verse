-- =====================================================
-- 090: Tell the seller about every new order
-- =====================================================
-- App checkouts (cash on delivery and ThriftCoin) create the order through
-- the create_buyer_cod_order / create_buyer_coin_order RPCs, and nothing
-- told the seller: no in-app notification, no bell badge. Only website
-- orders did, because actions/orders.ts inserts the `new_order` row itself.
--
-- This trigger writes that row for every single-product order, whatever
-- created it, so old app builds already in people's hands are covered too.
-- Same title, body and data as the website's row, so the app's notification
-- list and tap handling need no change.
--
--   * Multi-product orders (product_id NULL) are skipped: only the website
--     makes them, it adds the items after the order row, and it writes a
--     better "N items" notification itself.
--   * The website's single-product path checks for this row and no longer
--     adds a second one (deploy that with or after this migration; before
--     it, a website order would get two rows).
--   * The push to the seller's phone is not sent from here (the database
--     can't call Expo). The app asks the website for it after checkout:
--     POST /api/orders/notify-seller.
--   * A failure here never blocks the order: the insert is wrapped.
--
-- Idempotent: safe to re-run. Statements are self-contained (SQL editor).

CREATE OR REPLACE FUNCTION public.orders_notify_seller_new_order()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_title  text;
  v_amount text;
  v_qty    text;
BEGIN
  IF NEW.seller_id IS NULL OR NEW.product_id IS NULL THEN
    RETURN NEW;
  END IF;
  IF NEW.status IN ('cancelled', 'refunded') THEN
    RETURN NEW;
  END IF;
  IF NEW.buyer_user_id IS NOT NULL AND NEW.buyer_user_id = NEW.seller_id THEN
    RETURN NEW;
  END IF;

  BEGIN
    IF EXISTS (
      SELECT 1 FROM notifications
       WHERE user_id = NEW.seller_id
         AND type = 'new_order'
         AND data ->> 'order_id' = NEW.id::text
    ) THEN
      RETURN NEW;
    END IF;

    SELECT title INTO v_title FROM products WHERE id = NEW.product_id;
    v_title := coalesce(nullif(trim(v_title), ''), 'Unknown product');

    -- "220" / "1,250" / "99.50": what toLocaleString() gives on the website.
    v_amount := CASE
      WHEN NEW.amount = trunc(NEW.amount) THEN to_char(NEW.amount, 'FM999,999,999,990')
      ELSE to_char(NEW.amount, 'FM999,999,999,990.00')
    END;
    v_qty := CASE WHEN coalesce(NEW.quantity, 1) > 1 THEN 'Qty: ' || NEW.quantity || ' · ' ELSE '' END;

    INSERT INTO notifications (user_id, title, body, type, data)
    VALUES (
      NEW.seller_id,
      coalesce(nullif(trim(NEW.buyer_name), ''), 'Someone') || ' ordered ' || v_title,
      v_qty || 'Rs.' || v_amount || ' · ' || coalesce(NEW.order_code, ''),
      'new_order',
      jsonb_build_object(
        'href', '/order/' || NEW.id,
        'order_id', NEW.id,
        'status', coalesce(NEW.status, 'pending'),
        'product_title', v_title,
        'buyer_name', NEW.buyer_name,
        'amount', replace(v_amount, ',', '')
      )
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'orders_notify_seller_new_order failed for order %: %', NEW.id, SQLERRM;
  END;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS orders_notify_seller_new_order ON public.orders;

CREATE TRIGGER orders_notify_seller_new_order
AFTER INSERT ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.orders_notify_seller_new_order();
