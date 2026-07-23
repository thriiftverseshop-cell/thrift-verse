-- Exclude sold-out items from semantic product search.
--
-- Previously the function filtered only on `status = 'available'`, but a product
-- can reach availability_count 0 while its status flag is still 'available'.
-- Those items are effectively sold out and must not appear in search results
-- (matching the exclusion now applied to the explore/store listing queries).

CREATE OR REPLACE FUNCTION semantic_product_search(
  query_embedding vector(384),
  match_threshold float DEFAULT 0.3,
  match_count int DEFAULT 10
)
RETURNS TABLE (
  id uuid,
  store_id uuid,
  title text,
  description text,
  category text,
  price numeric,
  cover_image text,
  other_images text[],
  availability_count integer,
  status text,
  created_at timestamptz,
  updated_at timestamptz,
  similarity float
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT
    p.id,
    p.store_id,
    p.title,
    p.description,
    p.category,
    p.price,
    p.cover_image,
    p.other_images,
    p.availability_count,
    p.status,
    p.created_at,
    p.updated_at,
    1 - (p.embedding <=> query_embedding) as similarity
  FROM products p
  WHERE p.embedding IS NOT NULL
    AND p.status = 'available'
    AND p.is_active = true
    AND p.availability_count > 0
    AND 1 - (p.embedding <=> query_embedding) > match_threshold
  ORDER BY p.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;
