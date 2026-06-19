-- Public, UUID-keyed order receipt fetch for guest buyers.
--
-- Why: the buyer receipt screen (app/purchase/[id].tsx → useOrderDetail →
-- getOrderById) reads `orders` through the anon/auth client, which is gated by
-- RLS. The buyer SELECT policy matches lower(buyer_email) = auth email
-- (migration 011), so a *guest* (no JWT) can't see the order they just placed
-- and therefore can't see their invoice. The web shows the same data on its
-- public /order/[id] page via a service-role fetch; mobile only has the anon
-- key, so it needs a SECURITY DEFINER RPC to read the row server-side.
--
-- The order id is an unguessable UUID the buyer just received, so exposing the
-- receipt by id mirrors the web's existing public order view. Seller earnings
-- and platform fee are stripped from the payload (the buyer receipt never shows
-- them). Shape matches what app/order/utils/mapOrderResponse.ts consumes:
-- the order row with nested product + seller, plus order_items.

CREATE OR REPLACE FUNCTION public.get_order_receipt(p_order_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'order', (to_jsonb(o.*) - 'sellers_earning' - 'platform_earnings'),
    'product', (
      SELECT jsonb_build_object(
        'id', p.id, 'title', p.title,
        'cover_image', p.cover_image, 'price', p.price
      )
      FROM products p
      WHERE p.id = o.product_id
    ),
    'seller', (
      SELECT jsonb_build_object(
        'id', pr.id, 'name', pr.name, 'store_username', pr.store_username
      )
      FROM profiles pr
      WHERE pr.id = o.seller_id
    ),
    'order_items', COALESCE(
      (
        SELECT jsonb_agg(to_jsonb(oi.*) ORDER BY oi.created_at)
        FROM order_items oi
        WHERE oi.order_id = o.id
      ),
      '[]'::jsonb
    )
  )
  FROM orders o
  WHERE o.id = p_order_id;
$$;

GRANT EXECUTE ON FUNCTION public.get_order_receipt(uuid) TO anon, authenticated;
