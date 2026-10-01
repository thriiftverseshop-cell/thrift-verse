import { NextRequest, NextResponse } from 'next/server';
import { createServiceRoleClient } from '@/lib/supabase/server';
import { clientKey, rateLimit } from '@/lib/rateLimit';
import { generateEmbedding } from '@/lib/ai/embeddings';
import { ProductWithStore } from '@/types/database';
import { SemanticSearchResponse } from '@/types/search';
import { isSellerVisible } from '@/lib/seller-visibility';

// Vercel serverless function configuration
// Increase timeout for AI model loading (first request can take 5-10s)
export const maxDuration = 30; // 30 seconds (requires Vercel Pro for >10s)
export const dynamic = 'force-dynamic'; // Don't cache API responses

// This route runs ONNX inference in-process, so a request costs CPU-seconds
// rather than milliseconds. See lib/rateLimit for what this does and does not
// guarantee.
const RATE_LIMIT = { limit: 10, windowMs: 60_000 };

/** Long inputs cost proportionally more to embed; nothing legitimate is longer. */
const MAX_QUERY_LENGTH = 200;

export async function POST(request: NextRequest) {
  const startTime = Date.now();

  const limit_ = rateLimit(clientKey(request), RATE_LIMIT);
  if (!limit_.ok) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(limit_.retryAfter) } }
    );
  }

  try {
    // Parse request body
    const body = await request.json();
    const { query, limit = 6, minSimilarity = 0.3 } = body;

    // Validate query
    if (!query || typeof query !== 'string' || query.trim().length === 0) {
      return NextResponse.json(
        { error: 'Query is required' },
        { status: 400 }
      );
    }

    if (query.length > MAX_QUERY_LENGTH) {
      return NextResponse.json(
        { error: `Query must be ${MAX_QUERY_LENGTH} characters or fewer` },
        { status: 400 }
      );
    }

    // Generate embedding for the query
    console.log('Generating embedding for query:', query);
    const queryEmbedding = await generateEmbedding(query);

    // Search Supabase using the semantic_product_search function
    const supabase = createServiceRoleClient();
    const { data: products, error } = await supabase.rpc('semantic_product_search', {
      query_embedding: queryEmbedding,
      match_threshold: minSimilarity,
      match_count: limit
    });

    if (error) {
      console.error('Supabase search error:', error);
      return NextResponse.json(
        { error: 'Search failed' },
        { status: 500 }
      );
    }

    // If no results, return empty array
    if (!products || products.length === 0) {
      const processingTimeMs = Date.now() - startTime;
      return NextResponse.json({
        results: [],
        query,
        count: 0,
        processingTimeMs
      });
    }

    // Fetch store information for each product
    const storeIds = [...new Set(products.map((p: any) => p.store_id))];
    const { data: stores, error: storesError } = await supabase
      .from('profiles')
      .select('id, name, store_username, currency, listing_visible')
      .in('id', storeIds);

    if (storesError) {
      console.error('Error fetching stores:', storesError);
    }

    // Create store map for quick lookup
    const storeMap = new Map(stores?.map(s => [s.id, s]) || []);

    // Combine products with store data and similarity scores. Unverified
    // stores' listings stay hidden from buyers, as in the app.
    const results = products
      .filter((product: { store_id: string }) => isSellerVisible(storeMap.get(product.store_id)))
      .map((product: any) => ({
        product: {
          ...product,
          store: storeMap.get(product.store_id) || null
        } as ProductWithStore,
        similarity: product.similarity
      }));

    const processingTimeMs = Date.now() - startTime;

    const response: SemanticSearchResponse = {
      results,
      query,
      count: results.length,
      processingTimeMs
    };

    return NextResponse.json(response);

  } catch (error) {
    console.error('Semantic search error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
