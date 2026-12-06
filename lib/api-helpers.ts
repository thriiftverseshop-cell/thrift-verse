import { isNetworkError } from './fetch-with-retry';
import { onlyVisibleSellers, VISIBLE_SELLER_EMBED, withoutSellerGate } from './product-stores';
import { supabase } from './supabase';
import { Category, PaginatedResponse, ProductWithStore, Profile, Subcategory } from './types/database';

/**
 * Get all active categories (with their quality checklists), ordered the same
 * way the admin panel orders them. RLS only exposes active rows to the app.
 */
export const getCategories = async (): Promise<Category[]> => {
  try {
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true });

    if (error) {
      if (error.code === 'PGRST205') {
        console.warn('⚠️  categories table not found. Please run SQL migration.');
        return [];
      }
      if (isNetworkError(error)) console.warn('⚠️  Categories not loaded — network unavailable.');
      else console.error('Error fetching categories:', error);
      return [];
    }

    const categories = (data as Category[]) || [];
    const subcategories = await getSubcategories();
    // undefined = the 071 table isn't there yet, so the forms don't send its columns.
    if (!subcategories) return categories;
    return categories.map((category) => ({
      ...category,
      subcategories: subcategories.filter((sub) => sub.category_id === category.id),
    }));
  } catch (error) {
    console.error('Failed to fetch categories:', error);
    return [];
  }
};

const SUBCATEGORY_FIELDS = 'id, category_id, name, slug, icon, sort_order, is_active';

/**
 * Every sub-category (migration 071), hidden ones included so an old listing
 * can still name its own; pickers show only active ones. After 075 this also
 * holds the seller's own suggestions waiting for approval (status 'pending').
 * null when the table isn't there yet or the fetch failed.
 */
const getSubcategories = async (): Promise<Subcategory[] | null> => {
  try {
    const fetchRows = (fields: string) =>
      supabase
        .from('subcategories')
        .select(fields)
        .order('sort_order', { ascending: true })
        .order('name', { ascending: true });
    let { data, error } = await fetchRows(`${SUBCATEGORY_FIELDS}, status`);
    // 42703: no status column — 075 isn't applied yet.
    if (error?.code === '42703') ({ data, error } = await fetchRows(SUBCATEGORY_FIELDS));
    if (error) {
      if (error.code !== 'PGRST205' && !isNetworkError(error)) console.error('Error fetching subcategories:', error);
      return null;
    }
    return (data as unknown as Subcategory[]) ?? [];
  } catch (error) {
    console.error('Failed to fetch subcategories:', error);
    return null;
  }
};

/**
 * Get all available products with store information
 */
export const getAllAvailableProducts = async (limit = 20, offset = 0): Promise<PaginatedResponse<ProductWithStore>> => {
  try {
    const { data: rows, error, count } = await onlyVisibleSellers(
      supabase
        .from('products')
        .select(`*, ${VISIBLE_SELLER_EMBED}`, { count: 'exact' })
        .eq('is_active', true)
        .eq('verification_status', 'verified')
        .eq('status', 'available')
        // status can lag behind stock — a sold-out listing may still say "available".
        .gt('availability_count', 0),
    )
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);
    const products = rows?.map(withoutSellerGate);

    if (error) {
      if (error.code === 'PGRST205') {
        console.warn('⚠️  products table not found. Please run SQL migration.');
        return { data: [], count: 0 };
      }
      console.error('Error fetching products:', error);
      throw new Error(error.message);
    }

    if (!products || products.length === 0) {
      return { data: [], count };
    }

    // Get unique store IDs
    const storeIds = [...new Set(products.map((p) => p.store_id))];

    // Fetch all stores
    const { data: stores, error: storesError } = await supabase
      .from('profiles')
      .select('id, name, store_username, currency')
      .in('id', storeIds);

    if (storesError) {
      console.error('Error fetching stores:', storesError);
      throw new Error(storesError.message);
    }

    // Create a map for quick lookup
    const storeMap = new Map(stores?.map((s) => [s.id, s]) || []);

    // Combine products with their stores
    const productsWithStores: ProductWithStore[] = products.map((product) => ({
      ...product,
      store: storeMap.get(product.store_id) || null,
    }));

    return { data: productsWithStores, count };
  } catch (error) {
    console.error('Failed to fetch all products:', error);
    return { data: [], count: 0 };
  }
};

/**
 * Get all stores (profiles with role 'USER')
 */
export const getAllStores = async (limit = 15, offset = 0): Promise<PaginatedResponse<Profile>> => {
  try {
    const { data: stores, error, count } = await supabase
      .from('profiles')
      .select('*', { count: 'exact' })
      .eq('role', 'USER')
      .eq('is_verified', true)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      if (error.code === 'PGRST205') {
        console.warn('⚠️  profiles table not found. Please run SQL migration.');
        return { data: [], count: 0 };
      }
      console.error('Error fetching stores:', error);
      throw new Error(error.message);
    }

    return { data: stores || [], count };
  } catch (error) {
    console.error('Failed to fetch all stores:', error);
    return { data: [], count: 0 };
  }
};

/**
 * Get product by ID with store information
 */
export const getProductById = async (id: string): Promise<ProductWithStore | null> => {
  try {
    // Fetch product
    const { data: product, error: productError } = await supabase
      .from('products')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (productError || !product) {
      console.error('Error fetching product by ID:', productError);
      return null;
    }

    // Fetch store profile
    const { data: store, error: storeError } = await supabase
      .from('profiles')
      .select('id, name, store_username, currency')
      .eq('id', product.store_id)
      .maybeSingle();

    if (storeError || !store) {
      console.error('Error fetching store profile:', storeError);
      return null;
    }

    // Combine product and store data
    return {
      ...product,
      store,
    };
  } catch (error) {
    console.error('Failed to fetch product by ID:', error);
    return null;
  }
};
