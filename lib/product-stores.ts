import { supabase } from "@/lib/supabase";
import type { Product, ProductWithStore } from "@/lib/types/database";

/**
 * Adds each listing's store (name, @handle, avatar) with one profiles lookup.
 * A store that can't be read comes back as null. No React here.
 */
export async function attachStores(products: Product[]): Promise<ProductWithStore[]> {
  const storeIds = [...new Set(products.map((p) => p.store_id))];
  if (storeIds.length === 0) return [];

  const { data: stores } = await supabase
    .from("profiles")
    .select("id, name, store_username, currency, profile_image")
    .in("id", storeIds);
  const storeById = new Map((stores ?? []).map((s: { id: string }) => [s.id, s]));

  return products.map((p) => ({ ...p, store: (storeById.get(p.store_id) as ProductWithStore["store"]) ?? null }));
}
