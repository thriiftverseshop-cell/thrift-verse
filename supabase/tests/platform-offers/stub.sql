\set ON_ERROR_STOP 1
-- Extra stubs on top of ../price-offers/stub.sql so 013/014/071/072 apply:
-- the products.category text + created_at the real table has, order_items,
-- orders.updated_at, and a minimal campaigns table (054's columns that 072 reads).
CREATE OR REPLACE FUNCTION public.handle_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at = NOW(); RETURN NEW; END $$;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS category text;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();
CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid primary key default gen_random_uuid(), order_id uuid not null, product_id uuid not null,
  product_name text not null default 'x', cover_image text, price numeric not null, quantity int not null,
  created_at timestamptz default now());
CREATE TABLE IF NOT EXISTS public.campaigns (
  id uuid primary key default gen_random_uuid(), title text,
  status text NOT NULL DEFAULT 'draft', starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL,
  deleted_at timestamptz);
GRANT SELECT ON public.products TO anon, authenticated, service_role;
