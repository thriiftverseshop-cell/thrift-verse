'use server';

import { createServiceRoleClient } from '@/lib/supabase/server';
import { Category } from '@/types/database';

/**
 * Get all active categories (with their quality checklists), ordered the same
 * way the admin panel orders them. Used for the explore category filters.
 */
export async function getCategories(): Promise<Category[]> {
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
