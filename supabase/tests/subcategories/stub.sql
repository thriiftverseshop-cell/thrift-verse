\set ON_ERROR_STOP 1
-- Just enough of the Supabase schema for 013 → 014 → 071: client roles and a
-- products table shaped like create-products-table.sql (category is free text).
CREATE EXTENSION IF NOT EXISTS pgcrypto;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; END IF; END $$;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
-- Supabase-like default: client roles get table privileges; RLS does the gating.
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
CREATE FUNCTION public.handle_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at = NOW(); RETURN NEW; END $$;
CREATE TABLE public.products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  title text not null,
  category text not null CHECK (category <> ''),
  price numeric(10,2) not null default 100,
  availability_count int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
GRANT SELECT ON public.products TO anon;
GRANT ALL ON public.products TO authenticated;
