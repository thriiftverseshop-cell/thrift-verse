\set ON_ERROR_STOP 1
-- Just enough of the Supabase schema for 013 → 014 → 071 → 075: client roles,
-- auth.users + auth.uid() (reads the test.uid setting), profiles with 050's
-- listing_visible, and a products table shaped like the real one (the columns
-- the Explore query filters on) with its owner RLS policies.
CREATE EXTENSION IF NOT EXISTS pgcrypto;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; END IF; END $$;
CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid primary key);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
-- Supabase-like defaults: client roles get table privileges (RLS does the
-- gating) and EXECUTE on every new function (so the migration's REVOKEs matter).
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated, service_role;
CREATE FUNCTION public.handle_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at = NOW(); RETURN NEW; END $$;
CREATE TABLE public.profiles (
  id uuid primary key, name text, seller_type text, is_verified boolean default false,
  listing_visible boolean GENERATED ALWAYS AS (COALESCE(seller_type,'closet') <> 'store' OR COALESCE(is_verified,false)) STORED);
CREATE TYPE product_status AS ENUM ('available','out_of_stock');
CREATE TYPE product_verification_status AS ENUM ('pending','verified','rejected');
CREATE TABLE public.products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  title text not null,
  description text,
  category text not null CHECK (category <> ''),
  price numeric(10,2) not null default 100,
  cover_image text not null default 'img',
  availability_count int not null default 1,
  status product_status not null default 'available',
  is_active boolean not null default true,
  verification_status product_verification_status not null default 'verified',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view available products" ON public.products FOR SELECT USING (status = 'available');
CREATE POLICY "Users can view their own products" ON public.products FOR SELECT USING (auth.uid() = store_id);
CREATE POLICY "Authenticated users can create products" ON public.products FOR INSERT TO authenticated WITH CHECK (auth.uid() = store_id);
CREATE POLICY "Users can update their own products" ON public.products FOR UPDATE TO authenticated USING (auth.uid() = store_id) WITH CHECK (auth.uid() = store_id);
