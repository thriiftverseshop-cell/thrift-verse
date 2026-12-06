import { fetchCampaignPage, fetchOfferProducts, type CampaignPageLoad } from "@/lib/campaign-page-api";
import { offerProductFilter, type CampaignPage, type CategoryNames } from "@/lib/campaign-page";
import type { ProductWithStore } from "@/lib/types/database";
import { fetchCategories } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";

/**
 * The campaign page (073) for a slug: basics, live offers, free delivery and
 * coin boost. Cached per slug at module scope like useCampaign, so reopening
 * from a poster draws instantly, and refetched on every focus so an admin
 * ending the campaign shows up promptly.
 */

export type CampaignPageStatus = "loading" | "ready" | "not_found" | "offline" | "failed" | "unsupported";

const cache = new Map<string, { page: CampaignPage | null; pending: Promise<CampaignPageLoad> | null }>();

function load(slug: string): Promise<CampaignPageLoad> {
  const hit = cache.get(slug);
  if (hit?.pending) return hit.pending;
  const entry = { page: hit?.page ?? null, pending: null as Promise<CampaignPageLoad> | null };
  entry.pending = fetchCampaignPage(slug).then((result) => {
    if (result.ok) entry.page = result.page;
    entry.pending = null;
    return result;
  });
  cache.set(slug, entry);
  return entry.pending;
}

export function useCampaignPage(slug: string) {
  const cached = cache.get(slug)?.page ?? null;
  const [state, setState] = useState<{ slug: string; page: CampaignPage | null; status: CampaignPageStatus }>(() => ({
    slug,
    page: cached,
    status: cached ? "ready" : "loading",
  }));
  const current = state.slug === slug ? state : { slug, page: cached, status: (cached ? "ready" : "loading") as CampaignPageStatus };

  const apply = useCallback(
    (result: CampaignPageLoad) => {
      setState((prev) => {
        if (result.ok) return { slug, page: result.page, status: "ready" };
        const base = prev.slug === slug ? prev : { slug, page: null, status: "loading" as CampaignPageStatus };
        // Keep what we had if a refetch fails (offline on the way back).
        return base.page && result.reason !== "not_found" ? base : { slug, page: null, status: result.reason };
      });
    },
    [slug],
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;
      load(slug).then((result) => {
        if (active) apply(result);
      });
      return () => {
        active = false;
      };
    }, [slug, apply]),
  );

  const [refreshing, setRefreshing] = useState(false);
  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      apply(await load(slug));
    } finally {
      setRefreshing(false);
    }
  }, [slug, apply]);

  return { page: current.page, status: current.status, refreshing, refresh };
}

/** Category / sub-category names by id, from the categories already in the store. */
export function useCategoryNames(): CategoryNames {
  const dispatch = useAppDispatch();
  const { categories, loaded, loading } = useAppSelector((s) => s.categories);
  useEffect(() => {
    if (!loaded && !loading) dispatch(fetchCategories());
  }, [loaded, loading, dispatch]);

  return useMemo(() => {
    const names: CategoryNames = { categories: {}, subcategories: {} };
    for (const category of categories) {
      names.categories[category.id] = category.name;
      for (const sub of category.subcategories ?? []) names.subcategories[sub.id] = sub.name;
    }
    return names;
  }, [categories]);
}

/** Listings the campaign's live offers cover, for "Products on offer". */
export function useCampaignOfferProducts(page: CampaignPage | null) {
  const filter = useMemo(() => offerProductFilter(page?.offers ?? []), [page?.offers]);
  const key = filter ? JSON.stringify(filter) : null;
  const [result, setResult] = useState<{ key: string | null; products: ProductWithStore[] }>({ key: null, products: [] });

  useEffect(() => {
    if (!filter || !key) return;
    let active = true;
    fetchOfferProducts(filter).then((products) => {
      if (active) setResult({ key, products: products ?? [] });
    });
    return () => {
      active = false;
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!key) return { products: [] as ProductWithStore[], loading: false };
  return result.key === key ? { products: result.products, loading: false } : { products: result.products, loading: true };
}
