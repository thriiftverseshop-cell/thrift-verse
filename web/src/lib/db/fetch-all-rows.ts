/**
 * Supabase returns at most 1000 rows per request and says nothing when it cuts
 * a result short, so a query that must see every row has to page through it.
 *
 * `run` needs a stable order (end with a unique column), or rows can repeat or
 * go missing between pages.
 */
const PAGE_SIZE = 1000

export async function fetchAllRows<T, E>(
  run: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: E | null }>
): Promise<{ data: T[]; error: E | null }> {
  const rows: T[] = []
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await run(from, from + PAGE_SIZE - 1)
    if (error) return { data: rows, error }
    rows.push(...(data ?? []))
    if ((data?.length ?? 0) < PAGE_SIZE) return { data: rows, error: null }
  }
}
