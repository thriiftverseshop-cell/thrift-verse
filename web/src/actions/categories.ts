'use server';

import { unstable_cache } from 'next/cache';
import { createServiceRoleClient } from '@/lib/supabase/server';
import { SEO_CATALOGUE_TAG } from '@/lib/revalidate';
import type { ProductDepartmentMap } from '@/lib/departments';
import type { ProductSubcategoryMap } from '@/lib/subcategories';
import { Brand, Category, Subcategory } from '@/types/database';

/**
 * Get all active categories (with their quality checklists), ordered the same
 * way the admin panel orders them. Used for the explore category filters.
 */
async function fetchCategories(): Promise<Category[]> {
  try {
    const supabase = createServiceRoleClient();

    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true });

    if (error) {
      console.error('Error fetching categories:', error);
      return [];
    }

    return (data as Category[]) || [];
  } catch (error) {
    console.error('Failed to fetch categories:', error);
    return [];
  }
}

/**
 * Categories change rarely, so one snapshot is shared by every caller for a
 * day. Callers used to hit the database (and, from the browser, a Server
 * Action invocation) on every visit. Tagged so it can be purged on demand.
 */
const cachedCategories = unstable_cache(fetchCategories, ['categories'], {
  revalidate: 86400,
  tags: ['categories'],
});

export async function getCategories(): Promise<Category[]> {
  return cachedCategories();
}

/**
 * Every sub-category (app migration 071), hidden ones too so a product page
 * can still name an old listing's; chips show only active ones. Empty until
 * 071 is applied. Cached like the categories, under the same tag.
 */
const SUBCATEGORY_COLUMNS = 'id, category_id, name, slug, sort_order, is_active';

async function fetchSubcategories(): Promise<Subcategory[]> {
  try {
    const supabase = createServiceRoleClient();
    // Plus `status` once 075 adds it (sellers' suggestions waiting for an
    // admin), so the product page can tell one from a hidden sub-category.
    const query = (columns: string) =>
      supabase
        .from('subcategories')
        .select(columns)
        .order('sort_order', { ascending: true })
        .order('name', { ascending: true });
    let { data, error } = await query(`${SUBCATEGORY_COLUMNS}, status`);
    if (error?.code === '42703' || error?.code === 'PGRST204') {
      ({ data, error } = await query(SUBCATEGORY_COLUMNS));
    }

    if (error) {
      // 42P01 / PGRST205: the table isn't there yet.
      if (error.code !== '42P01' && error.code !== 'PGRST205') {
        console.error('Error fetching subcategories:', error);
      }
      return [];
    }
    return (data as unknown as Subcategory[]) || [];
  } catch (error) {
    console.error('Failed to fetch subcategories:', error);
    return [];
  }
}

const cachedSubcategories = unstable_cache(fetchSubcategories, ['subcategories'], {
  revalidate: 86400,
  tags: ['categories'],
});

export async function getSubcategories(): Promise<Subcategory[]> {
  return cachedSubcategories();
}

/**
 * Which sub-category each live product is in (product id -> sub-category id),
 * for filtering the catalogue snapshot by ?sub=. Kept out of the shared
 * catalogue column list so a database without 071 still renders every page.
 * Busted with the catalogue, so a new listing shows under its chip as soon
 * as it shows on the page.
 */
async function fetchProductSubcategories(): Promise<ProductSubcategoryMap> {
  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase
      .from('products')
      .select('id, subcategory_id')
      .eq('is_active', true)
      .eq('verification_status', 'verified')
      .eq('status', 'available')
      .gt('availability_count', 0)
      .not('subcategory_id', 'is', null);

    if (error) {
      // 42703: the column isn't there until 071 is applied.
      if (error.code !== '42703') console.error('Error fetching product subcategories:', error);
      return {};
    }
    const map: ProductSubcategoryMap = {};
    for (const row of (data ?? []) as { id: string; subcategory_id: string }[]) {
      map[row.id] = row.subcategory_id;
    }
    return map;
  } catch (error) {
    console.error('Failed to fetch product subcategories:', error);
    return {};
  }
}

const cachedProductSubcategories = unstable_cache(
  fetchProductSubcategories,
  ['product-subcategories'],
  { revalidate: 86400, tags: [SEO_CATALOGUE_TAG] }
);

export async function getProductSubcategories(): Promise<ProductSubcategoryMap> {
  return cachedProductSubcategories();
}

/**
 * Who each live product is for (product id -> department, app migration 081),
 * for the Women / Men / Kids pills on /shop. Kept out of the shared catalogue
 * columns like the sub-categories, so a database without 081 still renders.
 */
async function fetchProductDepartments(): Promise<ProductDepartmentMap> {
  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase
      .from('products')
      .select('id, department')
      .eq('is_active', true)
      .eq('verification_status', 'verified')
      .eq('status', 'available')
      .gt('availability_count', 0)
      .not('department', 'is', null);

    if (error) {
      // 42703: the column isn't there until 081 is applied.
      if (error.code !== '42703') console.error('Error fetching product departments:', error);
      return {};
    }
    const map: ProductDepartmentMap = {};
    for (const row of (data ?? []) as unknown as { id: string; department: ProductDepartmentMap[string] }[]) {
      map[row.id] = row.department;
    }
    return map;
  } catch (error) {
    console.error('Failed to fetch product departments:', error);
    return {};
  }
}

const cachedProductDepartments = unstable_cache(
  fetchProductDepartments,
  ['product-departments'],
  { revalidate: 86400, tags: [SEO_CATALOGUE_TAG] }
);

export async function getProductDepartments(): Promise<ProductDepartmentMap> {
  return cachedProductDepartments();
}

/**
 * The brands shoppers can filter by (app migration 075): approved and shown,
 * A-Z. Brands sellers suggested stay out until an admin approves them (their
 * listings still show the name, from products.brand_name). Empty until 075 is
 * applied. Busted with the catalogue, so a newly approved brand gets its pill
 * when its listings next refresh.
 */
async function fetchBrands(): Promise<Brand[]> {
  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase
      .from('brands')
      .select('id, name, slug')
      .eq('status', 'approved')
      .eq('is_active', true)
      .order('name', { ascending: true });

    if (error) {
      // 42P01 / PGRST205: the table isn't there yet.
      if (error.code !== '42P01' && error.code !== 'PGRST205') {
        console.error('Error fetching brands:', error);
      }
      return [];
    }
    return (data as unknown as Brand[]) || [];
  } catch (error) {
    console.error('Failed to fetch brands:', error);
    return [];
  }
}

const cachedBrands = unstable_cache(fetchBrands, ['brands'], {
  revalidate: 86400,
  tags: ['categories', SEO_CATALOGUE_TAG],
});

export async function getBrands(): Promise<Brand[]> {
  return cachedBrands();
}
