DROP FUNCTION IF EXISTS public.lock_free_delivery_for_order(numeric, text, numeric);
CREATE FUNCTION public.lock_free_delivery_for_order(p_items_subtotal numeric, p_shipping_option text, p_shipping_fee numeric)
  RETURNS TABLE(campaign_id uuid, delivery_discount_amount numeric, payable_shipping_fee numeric)
  LANGUAGE sql AS $$ SELECT NULL::uuid, 0::numeric, 0::numeric WHERE false $$;
