/**
 * The product columns the Thriftverse-offer sale price needs
 * (lib/platform-offers): category_id + subcategory_id (app migration 071) and
 * price_changed_at (072).
 *
 * The explicit column lists in lib/db/columns can't simply name them: a select
 * naming a column that doesn't exist yet fails the whole query, which would
 * blank the catalogue and storefronts until both migrations are applied. So a
 * read asks for them and, when the database says a column is missing, asks
 * again without them and stops trying for a few minutes.
 *
 * Once 071 and 072 are live everywhere, these can move into
 * PRODUCT_CARD_COLUMNS and this helper can go.
 */

export const OFFER_PRODUCT_COLUMNS = 'category_id,subcategory_id,price_changed_at';

const RETRY_AFTER_MS = 5 * 60 * 1000;
let missingUntil = 0;

function isMissingColumn(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false;
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    /column .* does not exist/i.test(error.message ?? '')
  );
}

/**
 * Runs `run(columns)` with the offer columns appended to `baseColumns`,
 * falling back to `baseColumns` alone while they don't exist yet.
 */
export async function selectWithOfferColumns<
  R extends { error: { code?: string; message?: string } | null },
>(baseColumns: string, run: (columns: string) => PromiseLike<R>): Promise<R> {
  if (Date.now() >= missingUntil) {
    const result = await run(`${baseColumns},${OFFER_PRODUCT_COLUMNS}`);
    if (!isMissingColumn(result.error)) return result;
    missingUntil = Date.now() + RETRY_AFTER_MS;
  }
  return run(baseColumns);
}

/**
 * The brand columns (app migration 075): the picked brand, its display name
 * (kept by a trigger, so a brand waiting for approval still shows), the
 * seller's "Is it original?" answer, and a waiting sub-category's name.
 * Same fallback as the offer columns, kept separate so a database with
 * 071/072 but not 075 still gets the offer columns.
 */
export const BRAND_PRODUCT_COLUMNS = 'brand_id,brand_name,authenticity,subcategory_name';

const BRAND_COLUMN_NAMES = BRAND_PRODUCT_COLUMNS.split(',');
let brandsMissingUntil = 0;

/**
 * Whether the missing column is one of the brand ones. A message naming some
 * other column (an offer column, say) is left for the caller's own fallback.
 */
function isMissingBrandColumn(error: { code?: string; message?: string } | null | undefined) {
  if (!isMissingColumn(error)) return false;
  const message = error?.message ?? '';
  // "column products.brand_id does not exist" (42703) or
  // "Could not find the 'brand_id' column of 'products'" (PGRST204).
  const named =
    /column\s+(?:"?\w+"?\.)?"?(\w+)"?\s+does not exist/i.exec(message)?.[1] ??
    /'(\w+)' column/i.exec(message)?.[1];
  return !named || BRAND_COLUMN_NAMES.includes(named);
}

/**
 * Runs `run(columns)` with the brand columns appended to `baseColumns`,
 * falling back to `baseColumns` alone while they don't exist yet. Nest it
 * inside selectWithOfferColumns to get both.
 */
export async function selectWithBrandColumns<
  R extends { error: { code?: string; message?: string } | null },
>(baseColumns: string, run: (columns: string) => PromiseLike<R>): Promise<R> {
  if (Date.now() >= brandsMissingUntil) {
    const result = await run(`${baseColumns},${BRAND_PRODUCT_COLUMNS}`);
    if (!isMissingBrandColumn(result.error)) return result;
    brandsMissingUntil = Date.now() + RETRY_AFTER_MS;
  }
  return run(baseColumns);
}
