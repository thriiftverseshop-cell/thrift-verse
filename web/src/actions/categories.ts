'use server';

import { unstable_cache } from 'next/cache';
import { createServiceRoleClient } from '@/lib/supabase/server';
import { Category } from '@/types/database';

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
