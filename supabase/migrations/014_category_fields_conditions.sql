-- =====================================================
-- Migration 014: Per-category structured fields + condition tiers
-- =====================================================
-- The Thriftverse listing-standards document defines, per category:
--   * a minimum photo count + photo guidance
--   * a set of required information fields (brand, price, material, ...)
--   * its own condition tiers (labels/descriptions differ per category)
--
-- This migration:
--   1. Adds those columns to `categories`.
--   2. Adds `products.details` (jsonb) to store the structured field values
--      the seller entered, keyed by field key (a snapshot — admin edits to a
--      category never rewrite already-listed products).
--   3. Drops the old global `condition` CHECK so category-defined condition
--      values can be stored.
--   4. Re-seeds the 13 canonical categories from the document and retires the
--      old seed names that were merged/renamed.
-- =====================================================

-- 1. New category columns ------------------------------------------------
ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS conditions JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS fields JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS min_photos INTEGER NOT NULL DEFAULT 4,
  ADD COLUMN IF NOT EXISTS photo_guidance TEXT;

ALTER TABLE public.categories
  ADD CONSTRAINT categories_conditions_is_array CHECK (jsonb_typeof(conditions) = 'array') NOT VALID;
ALTER TABLE public.categories
  ADD CONSTRAINT categories_fields_is_array CHECK (jsonb_typeof(fields) = 'array') NOT VALID;

-- 2. Product structured detail values (snapshot) -------------------------
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS details JSONB NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN public.products.details IS
  'Snapshot of category structured-field values entered by the seller, keyed by field key.';

-- 3. Condition is now category-defined free text ------------------------
ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_condition_check;

-- 4. Retire old seed names that were merged / renamed -------------------
UPDATE public.categories SET is_active = FALSE
  WHERE name IN ('Accessories', 'Jewelry', 'Home & Decor');

-- 5. Upsert the 13 canonical categories from the document --------------
-- field type is one of: text | number | textarea. `id` == key (stable).
INSERT INTO public.categories
  (name, description, min_photos, photo_guidance, sort_order, is_active, fields, conditions)
VALUES
  (
    'Clothing',
    'Apparel and garments. Provide tag, fabric and measurement details.',
    4, 'Front, Back, Tag (size/brand), and any visible defects (if any)', 0, TRUE,
    '[
      {"id":"material","key":"material","label":"Material / fabric","type":"text","required":true},
      {"id":"brand","key":"brand","label":"Brand name","type":"text","required":true},
      {"id":"original_price","key":"original_price","label":"Original price","type":"number","required":true},
      {"id":"color","key":"color","label":"Color details","type":"text","required":true},
      {"id":"size","key":"size","label":"Size & flat lay measurements (length in inches)","type":"text","required":true},
      {"id":"defects","key":"defects","label":"Visible defects (if any)","type":"textarea","required":false}
    ]'::jsonb,
    '[
      {"value":"brand_new","label":"Brand New","description":"Unused, with original tags attached"},
      {"value":"excellent","label":"Excellent Condition","description":"No tags, no visible signs of wear"},
      {"value":"lightly_used","label":"Lightly Used","description":"Minor signs of use or wear"},
      {"value":"vintage","label":"Vintage Item","description":"Noticeable character, aging, or vintage wear"}
    ]'::jsonb
  ),
  (
    'Shoes',
    'Footwear of all kinds. Include sole and fit details.',
    4, 'Front, Side, Sole/Bottom, and any visible defects (if any)', 1, TRUE,
    '[
      {"id":"brand_model","key":"brand_model","label":"Brand & shoe model name","type":"text","required":true},
      {"id":"original_price","key":"original_price","label":"Original price","type":"number","required":true},
      {"id":"shoe_size","key":"shoe_size","label":"Shoe size","type":"text","required":true},
      {"id":"material_color","key":"material_color","label":"Material & color","type":"text","required":true},
      {"id":"sole_condition","key":"sole_condition","label":"Sole condition & comfort/performance (if applicable)","type":"text","required":false},
      {"id":"included_accessories","key":"included_accessories","label":"Included accessories (box, extra laces, dust bag, etc.)","type":"text","required":false},
      {"id":"defects","key":"defects","label":"Scratches, stains, tears, sole damage or defects (if any)","type":"textarea","required":false}
    ]'::jsonb,
    '[
      {"value":"brand_new","label":"Brand New","description":"Unused, with original box/tags"},
      {"value":"excellent","label":"Excellent Condition","description":"Minimal to no visible signs of wear"},
      {"value":"lightly_used","label":"Lightly Used","description":"Minor creases, sole wear, or marks"},
      {"value":"vintage","label":"Vintage / Preloved","description":"Visible aging, wear, or collector character"}
    ]'::jsonb
  ),
  (
    'Accessories & Jewelry',
    'Watches, jewelry, belts, eyewear and other accessories.',
    4, 'Front, Back, Close-up details, and any visible defects (if any)', 2, TRUE,
    '[
      {"id":"product_name","key":"product_name","label":"Product name & type","type":"text","required":true},
      {"id":"brand","key":"brand","label":"Brand name (if available)","type":"text","required":false},
      {"id":"original_price","key":"original_price","label":"Original price","type":"number","required":true},
      {"id":"material","key":"material","label":"Material / metal","type":"text","required":true},
      {"id":"variant","key":"variant","label":"Color, size, or variant","type":"text","required":true},
      {"id":"included_accessories","key":"included_accessories","label":"Included accessories or packaging (box, pouch, certificate, etc.)","type":"text","required":false},
      {"id":"defects","key":"defects","label":"Tarnishing, missing stones, scratches, damage or defects (if any)","type":"textarea","required":false}
    ]'::jsonb,
    '[
      {"value":"brand_new","label":"Brand New","description":"Unused, with original tags/packaging"},
      {"value":"excellent","label":"Excellent Condition","description":"Minimal to no visible signs of use"},
      {"value":"lightly_used","label":"Lightly Used","description":"Minor scratches, marks, or wear"},
      {"value":"vintage","label":"Vintage / Preloved","description":"Visible aging, character, or collectible wear"}
    ]'::jsonb
  ),
  (
    'Bags',
    'Handbags, backpacks, luggage and pouches.',
    4, 'Front, Back, Inside/Tag details, and any visible defects (if any)', 3, TRUE,
    '[
      {"id":"brand_model","key":"brand_model","label":"Brand & bag model/type","type":"text","required":true},
      {"id":"original_price","key":"original_price","label":"Original price","type":"number","required":true},
      {"id":"material_color","key":"material_color","label":"Material & color","type":"text","required":true},
      {"id":"dimensions","key":"dimensions","label":"Size / dimensions","type":"text","required":true},
      {"id":"strap_condition","key":"strap_condition","label":"Strap / handle condition","type":"text","required":false},
      {"id":"included_accessories","key":"included_accessories","label":"Included accessories (dust bag, pouch, strap, etc.)","type":"text","required":false},
      {"id":"defects","key":"defects","label":"Stains, tears, peeling, scratches, broken zippers or defects (if any)","type":"textarea","required":false}
    ]'::jsonb,
    '[
      {"value":"brand_new","label":"Brand New","description":"Unused, with original tags/packaging"},
      {"value":"excellent","label":"Excellent Condition","description":"Minimal to no visible signs of use"},
      {"value":"lightly_used","label":"Lightly Used","description":"Minor scratches, creases, or wear"},
      {"value":"vintage","label":"Vintage / Preloved","description":"Visible aging, character, or vintage wear"}
    ]'::jsonb
  ),
  (
    'Electronics',
    'Phones, laptops, audio and other electronic devices.',
    4, 'Front, Back, Accessories/Ports, and any visible defects (if any)', 4, TRUE,
    '[
      {"id":"brand_model","key":"brand_model","label":"Brand & model name","type":"text","required":true},
      {"id":"original_price","key":"original_price","label":"Original price","type":"number","required":true},
      {"id":"specs","key":"specs","label":"Storage / specifications (if applicable)","type":"text","required":false},
      {"id":"variant","key":"variant","label":"Color & variant","type":"text","required":true},
      {"id":"battery_health","key":"battery_health","label":"Battery health / performance (if applicable)","type":"text","required":false},
      {"id":"included_accessories","key":"included_accessories","label":"Included accessories (charger, box, cable, etc.)","type":"text","required":false},
      {"id":"defects","key":"defects","label":"Scratches, dents, cracks, or functional issues (if any)","type":"textarea","required":false}
    ]'::jsonb,
    '[
      {"value":"brand_new","label":"Brand New","description":"Unused, with original packaging/accessories"},
      {"value":"excellent","label":"Excellent Condition","description":"Fully functional, no major visible signs of use"},
      {"value":"lightly_used","label":"Lightly Used","description":"Minor signs of use or cosmetic wear"},
      {"value":"repair_history","label":"Repair History / Heavy Wear","description":"Visible wear, replaced parts, or repair history"}
    ]'::jsonb
  ),
  (
    'Furniture',
    'Home and office furniture.',
    4, 'Front, Back, Side view, and any visible defects (if any)', 5, TRUE,
    '[
      {"id":"furniture_type","key":"furniture_type","label":"Furniture type / category","type":"text","required":true},
      {"id":"original_price","key":"original_price","label":"Original price","type":"number","required":true},
      {"id":"material_color","key":"material_color","label":"Material & color","type":"text","required":true},
      {"id":"dimensions","key":"dimensions","label":"Dimensions / size","type":"text","required":true},
      {"id":"brand","key":"brand","label":"Brand name (if available)","type":"text","required":false},
      {"id":"defects","key":"defects","label":"Scratches, stains, dents, cracks or defects (if any)","type":"textarea","required":false}
    ]'::jsonb,
    '[
      {"value":"brand_new","label":"Brand New","description":"Unused, in perfect condition"},
      {"value":"excellent","label":"Excellent Condition","description":"Minimal to no visible signs of use"},
      {"value":"lightly_used","label":"Lightly Used","description":"Minor scratches, marks, or wear"},
      {"value":"vintage","label":"Vintage / Preloved","description":"Visible aging, character, or restoration history"}
    ]'::jsonb
  ),
  (
    'Books',
    'Books, textbooks and printed media.',
    4, 'Front cover, Back cover, Spine/Edition details, and any damaged pages or defects (if any)', 6, TRUE,
    '[
      {"id":"title_author","key":"title_author","label":"Book title & author","type":"text","required":true},
      {"id":"original_price","key":"original_price","label":"Original price","type":"number","required":true},
      {"id":"publisher_edition","key":"publisher_edition","label":"Publisher & edition (if available)","type":"text","required":false},
      {"id":"genre","key":"genre","label":"Genre / category","type":"text","required":true},
      {"id":"language","key":"language","label":"Language","type":"text","required":true},
      {"id":"defects","key":"defects","label":"Highlights, markings, torn pages or defects (if any)","type":"textarea","required":false}
    ]'::jsonb,
    '[
      {"value":"brand_new","label":"Brand New","description":"Unused, in perfect condition"},
      {"value":"excellent","label":"Excellent Condition","description":"Clean pages with minimal signs of handling"},
      {"value":"lightly_used","label":"Lightly Used","description":"Minor folds, marks, or wear"},
      {"value":"vintage","label":"Vintage / Preloved","description":"Visible aging, annotations, yellowing, or worn edges"}
    ]'::jsonb
  ),
  (
    'Toys',
    'Toys, games and collectibles.',
    4, 'Front, Back, Packaging/Accessories, and any visible defects (if any)', 7, TRUE,
    '[
      {"id":"toy_name_brand","key":"toy_name_brand","label":"Toy name & brand","type":"text","required":true},
      {"id":"original_price","key":"original_price","label":"Original price","type":"number","required":true},
      {"id":"age_group","key":"age_group","label":"Age group suitability","type":"text","required":true},
      {"id":"material_color","key":"material_color","label":"Material & color","type":"text","required":true},
      {"id":"included_accessories","key":"included_accessories","label":"Included accessories or missing parts (if any)","type":"text","required":false},
      {"id":"defects","key":"defects","label":"Stains, cracks, loose parts or defects (if any)","type":"textarea","required":false}
    ]'::jsonb,
    '[
      {"value":"brand_new","label":"Brand New","description":"Unused, with original packaging/tags"},
      {"value":"excellent","label":"Excellent Condition","description":"Clean and fully functional with minimal signs of use"},
      {"value":"lightly_used","label":"Lightly Used","description":"Minor scratches, marks, or wear"},
      {"value":"vintage","label":"Vintage / Preloved","description":"Visible aging, wear, or collectible character"}
    ]'::jsonb
  ),
  (
    'Sports',
    'Sports gear, equipment and activewear.',
    4, 'Front, Back, Brand/Size details, and any visible defects (if any)', 8, TRUE,
    '[
      {"id":"product_name_brand","key":"product_name_brand","label":"Product name & brand","type":"text","required":true},
      {"id":"original_price","key":"original_price","label":"Original price","type":"number","required":true},
      {"id":"sport_type","key":"sport_type","label":"Sport / category type","type":"text","required":true},
      {"id":"specs","key":"specs","label":"Size / specifications","type":"text","required":true},
      {"id":"material_color","key":"material_color","label":"Material & color","type":"text","required":true},
      {"id":"included_accessories","key":"included_accessories","label":"Included accessories or missing parts (if any)","type":"text","required":false},
      {"id":"defects","key":"defects","label":"Tears, dents, stains, cracks or defects (if any)","type":"textarea","required":false}
    ]'::jsonb,
    '[
      {"value":"brand_new","label":"Brand New","description":"Unused, with original tags/packaging"},
      {"value":"excellent","label":"Excellent Condition","description":"Minimal signs of use, fully functional"},
      {"value":"lightly_used","label":"Lightly Used","description":"Minor wear, marks, or scratches"},
      {"value":"vintage","label":"Vintage / Preloved","description":"Visible wear, aging, or collector character"}
    ]'::jsonb
  ),
  (
    'Home & Garden',
    'Home décor, kitchenware and garden items.',
    4, 'Front, Back, Close-up details, and any visible defects (if any)', 9, TRUE,
    '[
      {"id":"product_name","key":"product_name","label":"Product name / category","type":"text","required":true},
      {"id":"original_price","key":"original_price","label":"Original price","type":"number","required":true},
      {"id":"material_color","key":"material_color","label":"Material & color","type":"text","required":true},
      {"id":"dimensions","key":"dimensions","label":"Dimensions / size","type":"text","required":true},
      {"id":"brand","key":"brand","label":"Brand name (if available)","type":"text","required":false},
      {"id":"defects","key":"defects","label":"Stains, cracks, dents, scratches or defects (if any)","type":"textarea","required":false}
    ]'::jsonb,
    '[
      {"value":"brand_new","label":"Brand New","description":"Unused, in perfect condition"},
      {"value":"excellent","label":"Excellent Condition","description":"Minimal to no visible signs of use"},
      {"value":"lightly_used","label":"Lightly Used","description":"Minor scratches, marks, or wear"},
      {"value":"vintage","label":"Vintage / Preloved","description":"Visible aging, character, or decorative wear"}
    ]'::jsonb
  ),
  (
    'Beauty & Health',
    'Cosmetics, skincare and wellness products.',
    4, 'Front packaging, Back packaging, Brand/Label details, and product texture or any visible defects (if any)', 10, TRUE,
    '[
      {"id":"brand_type","key":"brand_type","label":"Brand name & product type","type":"text","required":true},
      {"id":"original_price","key":"original_price","label":"Original price","type":"number","required":true},
      {"id":"variant","key":"variant","label":"Shade / variant / fragrance (if applicable)","type":"text","required":false},
      {"id":"quantity","key":"quantity","label":"Quantity or volume (ml/g)","type":"text","required":true},
      {"id":"expiry","key":"expiry","label":"Expiry or manufacturing date","type":"text","required":true},
      {"id":"ingredients","key":"ingredients","label":"Ingredient / material info (if applicable)","type":"textarea","required":false},
      {"id":"defects","key":"defects","label":"Leakage, damage, missing seal or defects (if any)","type":"textarea","required":false}
    ]'::jsonb,
    '[
      {"value":"brand_new","label":"Brand New","description":"Unused and sealed in original packaging"},
      {"value":"excellent","label":"Excellent Condition","description":"Opened but unused / minimal handling"},
      {"value":"lightly_used","label":"Lightly Used","description":"Minor usage with good remaining quantity"},
      {"value":"vintage","label":"Vintage / Preloved","description":"Older packaging or collectible beauty item"}
    ]'::jsonb
  ),
  (
    'Automotive',
    'Vehicle parts, tools and accessories.',
    4, 'Front, Back, Brand/Model details, and any visible defects (if any)', 11, TRUE,
    '[
      {"id":"product_name_brand","key":"product_name_brand","label":"Product name & brand","type":"text","required":true},
      {"id":"original_price","key":"original_price","label":"Original price","type":"number","required":true},
      {"id":"compatibility","key":"compatibility","label":"Vehicle compatibility / model","type":"text","required":true},
      {"id":"specs","key":"specs","label":"Specifications, size, or variant","type":"text","required":true},
      {"id":"material_color","key":"material_color","label":"Material & color (if applicable)","type":"text","required":false},
      {"id":"included_accessories","key":"included_accessories","label":"Included accessories or missing parts (if any)","type":"text","required":false},
      {"id":"defects","key":"defects","label":"Dents, cracks, rust, damage or functional issues (if any)","type":"textarea","required":false}
    ]'::jsonb,
    '[
      {"value":"brand_new","label":"Brand New","description":"Unused, with original packaging"},
      {"value":"excellent","label":"Excellent Condition","description":"Fully functional with minimal signs of use"},
      {"value":"lightly_used","label":"Lightly Used","description":"Minor scratches, marks, or wear"},
      {"value":"heavily_used","label":"Heavily Used / Restored","description":"Visible wear, repairs, or restoration history"}
    ]'::jsonb
  ),
  (
    'Other',
    'Anything that does not fit the categories above.',
    4, 'Front, Back, Product details, and any visible defects (if any)', 12, TRUE,
    '[
      {"id":"product_name","key":"product_name","label":"Product name & category","type":"text","required":true},
      {"id":"brand","key":"brand","label":"Brand name (if available)","type":"text","required":false},
      {"id":"original_price","key":"original_price","label":"Original price","type":"number","required":true},
      {"id":"specs","key":"specs","label":"Size / specifications (if applicable)","type":"text","required":false},
      {"id":"material_variant","key":"material_variant","label":"Material, color, or variant","type":"text","required":true},
      {"id":"included_accessories","key":"included_accessories","label":"Included accessories or missing parts (if any)","type":"text","required":false},
      {"id":"defects","key":"defects","label":"Scratches, stains, cracks, damage or defects (if any)","type":"textarea","required":false}
    ]'::jsonb,
    '[
      {"value":"brand_new","label":"Brand New","description":"Unused, with original tags/packaging"},
      {"value":"excellent","label":"Excellent Condition","description":"Minimal to no visible signs of use"},
      {"value":"lightly_used","label":"Lightly Used","description":"Minor wear, marks, or signs of use"},
      {"value":"vintage","label":"Vintage / Preloved","description":"Visible aging, character, or wear"}
    ]'::jsonb
  )
ON CONFLICT (name) DO UPDATE SET
  description    = EXCLUDED.description,
  min_photos     = EXCLUDED.min_photos,
  photo_guidance = EXCLUDED.photo_guidance,
  sort_order     = EXCLUDED.sort_order,
  is_active      = TRUE,
  fields         = EXCLUDED.fields,
  conditions     = EXCLUDED.conditions,
  -- keep any admin-uploaded image
  image_url      = COALESCE(public.categories.image_url, EXCLUDED.image_url);

-- =====================================================
-- Run in Supabase SQL Editor. Verify:
--   - categories has 13 active rows with fields/conditions populated
--   - 'Accessories','Jewelry','Home & Decor' are is_active = false
--   - products.details exists (default '{}'), condition CHECK is gone
-- =====================================================
