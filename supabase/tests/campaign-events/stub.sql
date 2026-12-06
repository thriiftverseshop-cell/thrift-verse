\set ON_ERROR_STOP 1
-- Just enough Supabase for the entries create script, 050, 054–062, 040,
-- 042 (lock_free_delivery_for_order only), 019 (award_thriftcoin_for_order
-- only), 070 and 073.
CREATE EXTENSION IF NOT EXISTS pgcrypto;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; END IF; END $$;
CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid primary key, email text);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

CREATE TABLE public.profiles (
  id uuid primary key, seller_type text, store_username text,
  thriftcoin integer not null default 0, updated_at timestamptz default now());
CREATE TABLE public.coin_purchases (
  transaction_uuid text primary key, buyer_id uuid, status text,
  base_npr numeric, coins integer, created_at timestamptz default now());
CREATE TABLE public.orders (
  id uuid primary key default gen_random_uuid(), status text, buyer_email text, payment_method text,
  amount numeric, paid_with_thriftcoin boolean default false,
  thriftcoin_awarded integer, thriftcoin_awarded_at timestamptz,
  created_at timestamptz not null default now());

-- thriftcoin_settings lives in the admin repo's migrations (020): one row.
CREATE TABLE public.thriftcoin_settings (esewa_reward_percent numeric, cod_reward_percent numeric);
INSERT INTO public.thriftcoin_settings VALUES (2, 1);
CREATE FUNCTION public.get_thriftcoin_settings() RETURNS public.thriftcoin_settings
  LANGUAGE sql STABLE AS $$ SELECT * FROM public.thriftcoin_settings LIMIT 1 $$;

-- 072's offer targets point at categories (013) and sub-categories (071).
CREATE TABLE public.categories (id uuid primary key, name text);
CREATE TABLE public.subcategories (id uuid primary key, category_id uuid references public.categories(id), name text);
