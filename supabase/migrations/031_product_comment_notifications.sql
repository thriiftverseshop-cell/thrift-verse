-- =====================================================
-- 031 — Product-comment notifications (RLS-proof, both directions)
-- =====================================================
-- Fixes: seller replies never notified the original commenter.
--
-- Why the bug existed: notifications were created client-side from the app
-- (lib/database-helpers.ts → notifyProductComment). The notifications table's
-- RLS lets a signed-in user create a notification for a SELLER (the top-level
-- comment case → recipient = products.store_id) but NOT for an arbitrary buyer
-- (the reply case → recipient = the original commenter). So the reply insert
-- was silently rejected and the buyer got nothing.
--
-- Fix: create the notification in a SECURITY DEFINER trigger, which runs with
-- the function owner's privileges and therefore bypasses the recipient-based
-- RLS check. Handles BOTH directions:
--   * top-level comment  → notify the product's seller
--   * seller reply       → notify the parent comment's author
-- The client-side insert is removed in the same change to avoid duplicates.
--
-- Idempotent: safe to re-run.
-- =====================================================

CREATE OR REPLACE FUNCTION public.notify_product_comment()
RETURNS TRIGGER AS $$
DECLARE
  v_recipient  UUID;
  v_actor_name TEXT;
  v_preview    TEXT;
  v_title      TEXT;
BEGIN
  -- Resolve the recipient + title based on comment vs reply.
  IF NEW.parent_id IS NOT NULL THEN
    SELECT user_id INTO v_recipient
      FROM public.product_comments
      WHERE id = NEW.parent_id;
    v_title := 'New reply to your comment';
  ELSE
    SELECT store_id INTO v_recipient
      FROM public.products
      WHERE id = NEW.product_id;
    v_title := 'New comment on your listing';
  END IF;

  -- Nothing to do if there's no recipient or you'd be notifying yourself.
  IF v_recipient IS NULL OR v_recipient = NEW.user_id THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(name, 'Someone') INTO v_actor_name
    FROM public.profiles
    WHERE id = NEW.user_id;
  v_actor_name := COALESCE(v_actor_name, 'Someone');

  -- Match the previous client-side preview (80 chars + ellipsis).
  v_preview := CASE
                 WHEN char_length(NEW.body) > 80
                   THEN left(NEW.body, 80) || '…'
                 ELSE NEW.body
               END;

  INSERT INTO public.notifications (user_id, type, title, body, data)
  VALUES (
    v_recipient,
    'product_comment_added',
    v_title,
    v_actor_name || ': ' || v_preview,
    jsonb_build_object(
      'href', '/product/' || NEW.product_id,
      'product_id', NEW.product_id,
      'comment_preview', v_preview
    )
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS notify_product_comment_trigger ON public.product_comments;
CREATE TRIGGER notify_product_comment_trigger
  AFTER INSERT ON public.product_comments
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_product_comment();

-- =====================================================
-- Verify:
--   - Buyer posts a top-level comment → seller gets a notification.
--   - Seller replies → the original commenter (buyer) gets a notification.
--   - Commenting/replying to your own listing/comment creates no self-notification.
--   - Exactly ONE notification per comment (client-side insert removed).
-- =====================================================
