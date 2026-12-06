\set ON_ERROR_STOP 1
-- Just enough of the Supabase schema for 013 → 014 → 067 → 068 → 069 → 077:
-- client roles, auth.users + auth.uid() (reads the test.uid setting), the
-- storage tables 067 writes to, profiles (068's foreign key and seller check)
-- and a products table with the columns 013, 014 and 068 touch.
-- No pgcrypto on purpose: on Supabase it lives in the "extensions" schema,
-- outside the functions' search_path, so 077 must not need it.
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
CREATE SCHEMA storage;
CREATE TABLE storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
CREATE TABLE storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.profiles (
  id uuid primary key, name text, seller_type text, is_verified boolean default false,
  listing_visible boolean GENERATED ALWAYS AS (COALESCE(seller_type,'closet') <> 'store' OR COALESCE(is_verified,false)) STORED);
CREATE TABLE public.products (
  id uuid primary key default gen_random_uuid(), store_id uuid not null, title text not null,
  category text, condition text, cover_image text default 'img', price numeric(10,2) not null default 100,
  availability_count int not null default 1, status text not null default 'available',
  is_active boolean not null default true, verification_status text default 'verified');
