-- =====================================================
-- Which migrations does this database already have?
-- =====================================================
-- Read-only. Paste into the SQL Editor of the project you want to check
-- (prod: saaifilhhntxnxvudgym) and run. Each row tests one object the file
-- creates; applied = false means that file has not been run there.
--
-- Files that only replace a function body are checked by a string in the new
-- body. 009 re-creates 006/007's policies and can't be told apart from them.

WITH col AS (
  SELECT table_name || '.' || column_name AS c
  FROM information_schema.columns
  WHERE table_schema = 'public'
), fn AS (
  SELECT p.proname, p.prosrc
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
), trg AS (
  SELECT tgname FROM pg_trigger WHERE NOT tgisinternal
), checks(file, applied) AS (
  VALUES
  ('002_add_vector_search',                    EXISTS (SELECT 1 FROM col WHERE c = 'products.embedding')),
  ('003_referrals_core',                       to_regclass('public.referrals') IS NOT NULL),
  ('004_referral_atomic_rpcs',                 to_regclass('public.referral_events') IS NOT NULL),
  ('005_add_is_verified_to_profiles',          EXISTS (SELECT 1 FROM col WHERE c = 'profiles.is_verified')),
  ('006_buyer_order_insert_policy',            EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'orders' AND policyname = 'authenticated users can place orders')),
  ('007_guest_order_insert_policy',            EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'orders' AND policyname = 'anonymous users can place orders')),
  ('008_offer_code_checkout_rpcs',             EXISTS (SELECT 1 FROM fn WHERE proname = 'validate_offer_code_for_checkout')),
  ('010_create_buyer_cod_order_rpc',           EXISTS (SELECT 1 FROM fn WHERE proname = 'create_buyer_cod_order')),
  ('011_buyer_order_select_policy',            EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'orders' AND policyname = 'buyers can view their own orders')),
  ('012_add_condition_to_products',            EXISTS (SELECT 1 FROM col WHERE c = 'products.condition')),
  ('013_categories_and_checklist',             to_regclass('public.categories') IS NOT NULL),
  ('014_category_fields_conditions',           EXISTS (SELECT 1 FROM col WHERE c = 'categories.min_photos')),
  ('015_sanitize_store_username',              to_regclass('public.reserved_subdomains') IS NOT NULL),
  ('016_add_phone_number_to_profiles',         EXISTS (SELECT 1 FROM col WHERE c = 'profiles.phone_number')),
  ('017_add_thriftcoin_to_profiles',           EXISTS (SELECT 1 FROM col WHERE c = 'profiles.thriftcoin')),
  ('018_thriftcoin_award_on_order',            EXISTS (SELECT 1 FROM col WHERE c = 'orders.thriftcoin_awarded')),
  ('019_thriftcoin_purchase',                  EXISTS (SELECT 1 FROM col WHERE c = 'orders.paid_with_thriftcoin')),
  ('020_thriftcoin_admin_rpcs (admin)',        EXISTS (SELECT 1 FROM fn WHERE proname = 'get_thriftcoin_settings')),
  ('021_thriftcoin_topup',                     to_regclass('public.coin_purchases') IS NOT NULL),
  ('022_restock_on_order_cancel',              EXISTS (SELECT 1 FROM trg WHERE tgname = 'trg_restock_on_order_cancel')),
  ('023_get_order_receipt_rpc',                EXISTS (SELECT 1 FROM fn WHERE proname = 'get_order_receipt')),
  ('025_seller_onboarding_completed',          EXISTS (SELECT 1 FROM col WHERE c = 'profiles.seller_onboarding_completed')),
  ('026_cleanup_unconfirmed_users',            EXISTS (SELECT 1 FROM fn WHERE proname = 'purge_unconfirmed_users')),
  ('027_add_store_verification',               EXISTS (SELECT 1 FROM col WHERE c = 'profiles.pan_number')),
  ('028_onboarding_bonus_grant',               EXISTS (SELECT 1 FROM col WHERE c = 'thriftcoin_settings.onboarding_bonus')),
  ('029_enforce_onboarding_bonus_on_profiles', EXISTS (SELECT 1 FROM trg WHERE tgname = 'set_profile_onboarding_bonus_trigger')),
  ('030_product_comments',                     to_regclass('public.product_comments') IS NOT NULL),
  ('030_admin_adjust_user_thriftcoin (admin)', EXISTS (SELECT 1 FROM fn WHERE proname = 'admin_adjust_user_thriftcoin')),
  ('031_buyer_cancel_order',                   EXISTS (SELECT 1 FROM col WHERE c = 'orders.cancelled_at')),
  ('031_product_comment_notifications',        EXISTS (SELECT 1 FROM trg WHERE tgname = 'notify_product_comment_trigger')),
  ('032_realtime_notifications_profiles',      EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'notifications')),
  ('032_refund_requests',                      to_regclass('public.refund_requests') IS NOT NULL),
  ('033_seller_reviews',                       to_regclass('public.seller_reviews') IS NOT NULL),
  ('034_admin_offer_codes',                    to_regclass('public.admin_offer_codes') IS NOT NULL),
  ('035_admin_offer_code_cod_order',           EXISTS (SELECT 1 FROM fn WHERE proname = 'create_buyer_cod_order' AND prosrc ILIKE '%admin_offer%')),
  ('036_admin_offer_code_payment_metadata',    EXISTS (SELECT 1 FROM col WHERE c = 'payment_metadata.admin_offer_code_id')),
  ('037_payment_method_canonical',             EXISTS (SELECT 1 FROM trg WHERE tgname = 'trg_normalize_order_payment_method')),
  ('038_add_social_media_link',                EXISTS (SELECT 1 FROM col WHERE c = 'profiles.social_media_link')),
  ('039_payment_method_check',                 EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_payment_method_check')),
  ('040_free_delivery_campaigns',              EXISTS (SELECT 1 FROM col WHERE c = 'free_delivery_campaigns.condition_type')),
  ('040_relief_donations',                     to_regclass('public.relief_donations') IS NOT NULL),
  ('041_relief_donation_item_other',           EXISTS (SELECT 1 FROM col WHERE c = 'relief_donations.item_other')),
  ('042_free_delivery_checkout_wiring',        EXISTS (SELECT 1 FROM fn WHERE proname = 'lock_free_delivery_for_order')),
  ('043_saved_products',                       to_regclass('public.saved_products') IS NOT NULL),
  ('044_reels',                                to_regclass('public.reels') IS NOT NULL),
  ('045_reel_comments',                        to_regclass('public.reel_comments') IS NOT NULL),
  ('046_seller_earnings',                      EXISTS (SELECT 1 FROM col WHERE c = 'orders.revenue_pending_credited_at')),
  ('047_follows',                              to_regclass('public.follows') IS NOT NULL),
  ('048_store_reels',                          EXISTS (SELECT 1 FROM fn WHERE proname = 'reel_state')),
  ('049_unfollow_notifications',               EXISTS (SELECT 1 FROM trg WHERE tgname = 'trg_withdraw_new_follower')),
  ('050_ads',                                  to_regclass('public.ads') IS NOT NULL),
  ('050_store_confirmation_and_visibility',    EXISTS (SELECT 1 FROM col WHERE c = 'profiles.listing_visible')),
  ('051_shopping_preferences',                 EXISTS (SELECT 1 FROM col WHERE c = 'profiles.shopping_preferences')),
  ('052_stop_profile_resync_on_login',         EXISTS (SELECT 1 FROM fn WHERE proname = 'handle_new_user_profile' AND prosrc ILIKE '%NULLIF(profiles.name%')),
  ('053_auto_verify_verified_store_products',  EXISTS (SELECT 1 FROM trg WHERE tgname = 'trg_auto_verify_verified_store_product'))
)
SELECT file, applied FROM checks ORDER BY file;
