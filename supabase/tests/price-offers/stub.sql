\set ON_ERROR_STOP 1
CREATE EXTENSION IF NOT EXISTS pgcrypto;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; END IF; END $$;
CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid primary key);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
-- Supabase-like default: new functions executable by client roles
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated, service_role;
CREATE TABLE public.profiles (
  id uuid primary key, name text, store_username text, profile_image text,
  seller_type text, is_verified boolean default false,
  listing_visible boolean GENERATED ALWAYS AS (COALESCE(seller_type,'closet') <> 'store' OR COALESCE(is_verified,false)) STORED,
  thriftcoin integer default 0, updated_at timestamptz default now());
CREATE TYPE product_status AS ENUM ('available','out_of_stock');
CREATE TYPE product_verification_status AS ENUM ('pending','verified','rejected');
CREATE TABLE public.products (
  id uuid primary key default gen_random_uuid(), store_id uuid not null, title text not null,
  cover_image text default 'img', price numeric(10,2) not null, availability_count int not null default 1,
  status product_status not null default 'available', is_active boolean not null default true,
  verification_status product_verification_status not null default 'verified', updated_at timestamptz default now());
CREATE TABLE public.orders (
  id uuid primary key default gen_random_uuid(), seller_id uuid, product_id uuid, quantity int, buyer_email text, buyer_name text,
  shipping_address jsonb, transaction_code text, transaction_uuid text, amount numeric, shipping_fee numeric,
  items_subtotal numeric, discounted_items_total numeric, shipping_option text, payment_method text, status text,
  order_code text, sellers_earning numeric, platform_earnings numeric, offer_code_id uuid, offer_code_text text,
  offer_discount_percent numeric, offer_discount_amount numeric, admin_offer_code_id uuid, offer_source text,
  free_delivery_campaign_id uuid, delivery_discount_amount numeric, paid_with_thriftcoin boolean default false,
  thriftcoin_spent int default 0, thriftcoin_buyer_id uuid, created_at timestamptz default now());
CREATE TABLE public.notifications (id uuid primary key default gen_random_uuid(), user_id uuid, type text, title text, body text, data jsonb, created_at timestamptz default now());
CREATE TABLE public.payment_metadata (id uuid primary key default gen_random_uuid(), transaction_uuid text);
CREATE TABLE public.admin_offer_codes (id uuid primary key, code text, code_normalized text, deleted_at timestamptz, is_active boolean,
  condition_type text, max_uses int, use_count int, starts_at timestamptz, ends_at timestamptz, discount_type text, discount_percent numeric, discount_amount numeric);
CREATE TABLE public.free_delivery_campaigns (id uuid primary key);
CREATE FUNCTION public.validate_offer_code_for_checkout(uuid, text, numeric)
  RETURNS TABLE(discount_amount numeric, offer_code_id uuid, code text, discount_percent numeric)
  LANGUAGE sql AS $$ SELECT 10::numeric, gen_random_uuid(), 'X', 10::numeric WHERE false $$;
CREATE FUNCTION public.lock_free_delivery_for_order(numeric, text, numeric)
  RETURNS TABLE(campaign_id uuid, delivery_discount_amount numeric, payable_shipping_fee numeric)
  LANGUAGE sql AS $$ SELECT NULL::uuid, 0::numeric, 0::numeric WHERE false $$;
CREATE FUNCTION public.record_offer_code_usage(uuid,uuid,uuid,text,numeric,numeric,numeric,numeric,numeric) RETURNS void LANGUAGE sql AS $$ SELECT $$;
CREATE FUNCTION public.record_admin_offer_code_usage(uuid,uuid,uuid,text,numeric,numeric,numeric,numeric) RETURNS void LANGUAGE sql AS $$ SELECT $$;
CREATE FUNCTION public.record_free_delivery_campaign_usage(uuid,uuid,uuid,text,numeric,text,numeric,numeric) RETURNS void LANGUAGE sql AS $$ SELECT $$;
CREATE FUNCTION public.get_thriftcoin_settings() RETURNS TABLE(coins_per_npr int) LANGUAGE sql AS $$ SELECT 1 $$;
