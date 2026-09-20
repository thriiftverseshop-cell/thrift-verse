import { NextRequest, NextResponse } from 'next/server';
import { createServiceRoleClient } from '@/lib/supabase/server';
import { generateEmbedding, createProductSearchText } from '@/lib/ai/embeddings';
import { Product } from '@/types/database';

export const maxDuration = 60; // Allow up to 60 seconds for processing
export const dynamic = 'force-dynamic';

/** Cap per run so one invocation cannot run away with the 60s budget. */
const MAX_PRODUCTS_PER_RUN = 20;

/**
 * Fail closed. An unset CRON_SECRET means "nobody may run this", not "everybody
 * may" - the same stance as /api/revalidate, and for the same reason: the thing
 * being protected is billed CPU.
 */
function isAuthorized(request: NextRequest): boolean {
  const expected = process.env.CRON_SECRET;
  if (!expected) {
    console.error('CRON_SECRET is not set; refusing to generate embeddings');
    return false;
  }

  const auth = request.headers.get('authorization');
  if (auth && auth === `Bearer ${expected}`) return true;

  return request.nextUrl.searchParams.get('secret') === expected;
}

/**
 * Cron job endpoint to generate embeddings for products without embeddings.
 *
 * Auth is not optional here. This is the single most expensive code path in the
 * app: each call downloads the ~23MB MiniLM model into the function and runs up
 * to MAX_PRODUCTS_PER_RUN ONNX inferences, with maxDuration 60. Left open - as
 * it was - the URL is a button anyone (or any crawler that finds it) can press
 * to burn Fluid Active CPU, repeatedly and in parallel.
 *
 * Send "Authorization: Bearer $CRON_SECRET", which is what Vercel Cron sends.
 */
export async function GET(request: NextRequest) {
  const startTime = Date.now();

  if (!isAuthorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    console.log('🤖 Cron job started: Generate embeddings for products');

    const supabase = createServiceRoleClient();

    // Fetch products without embeddings (limit to 20 per run to avoid timeouts)
    const { data: products, error } = await supabase
      .from('products')
      .select('*')
      .is('embedding', null)
      .eq('is_active', true)
      .limit(MAX_PRODUCTS_PER_RUN);

    if (error) {
      console.error('Error fetching products:', error);
      return NextResponse.json(
        { error: 'Failed to fetch products', details: error.message },
        { status: 500 }
      );
    }

    if (!products || products.length === 0) {
      console.log('✅ No products need embeddings');
      return NextResponse.json({
        success: true,
        message: 'No products need embeddings',
        processed: 0,
        processingTimeMs: Date.now() - startTime
      });
    }

    console.log(`📊 Found ${products.length} products without embeddings`);

    // Process products
    let successCount = 0;
    let errorCount = 0;
    const errors: Array<{ productId: string; error: string }> = [];

    for (const product of products as Product[]) {
      try {
        // Create searchable text
        const searchText = createProductSearchText(product);

        // Generate embedding
        const embedding = await generateEmbedding(searchText);

        // Update database
        const { error: updateError } = await supabase
          .from('products')
          .update({
            embedding,
            embedding_model: 'Xenova/all-MiniLM-L6-v2',
            embedding_generated_at: new Date().toISOString()
          })
          .eq('id', product.id);

        if (updateError) {
          console.error(`❌ Failed to update product ${product.id}:`, updateError);
          errorCount++;
          errors.push({
            productId: product.id,
            error: updateError.message
          });
        } else {
          console.log(`✅ Generated embedding for: ${product.title}`);
          successCount++;
        }

        // Small delay to avoid overwhelming the system
        await new Promise(resolve => setTimeout(resolve, 100));

      } catch (error) {
        console.error(`❌ Error processing product ${product.id}:`, error);
        errorCount++;
        errors.push({
          productId: product.id,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    const processingTimeMs = Date.now() - startTime;

    console.log('📊 Cron job completed:', {
      success: successCount,
      errors: errorCount,
      total: products.length,
      timeMs: processingTimeMs
    });

    return NextResponse.json({
      success: true,
      processed: successCount,
      errors: errorCount,
      total: products.length,
      processingTimeMs,
      errorDetails: errors.length > 0 ? errors : undefined
    });

  } catch (error) {
    console.error('Cron job error:', error);
    return NextResponse.json(
      {
        error: 'Cron job failed',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}
