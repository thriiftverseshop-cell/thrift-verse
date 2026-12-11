import { blogPageHref, paginationItems } from '@/lib/blogs';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';

const ITEM =
  'inline-flex h-11 min-w-11 items-center justify-center rounded-full px-3 text-sm font-bold transition-colors';

/**
 * Page links under the /blogs grid: Previous, the numbers (first, last, and
 * around the current page, gaps as "…") and Next. Real links, so every page
 * can be crawled and opened in a new tab. Hidden when everything fits on one.
 */
export default function BlogPagination({ page, pageCount }: { page: number; pageCount: number }) {
  if (pageCount <= 1) return null;

  return (
    <nav aria-label="Journal pages" className="mt-12 flex flex-wrap items-center justify-center gap-2">
      {page > 1 ? (
        <Link href={blogPageHref(page - 1)} rel="prev" className={`${ITEM} bg-fill text-primary hover:bg-primary/10 gap-1`}>
          <ChevronLeft className="h-4 w-4" aria-hidden />
          Previous
        </Link>
      ) : (
        <span className={`${ITEM} bg-fill text-primary/35 gap-1`} aria-disabled="true">
          <ChevronLeft className="h-4 w-4" aria-hidden />
          Previous
        </span>
      )}

      <ol className="flex items-center gap-1.5">
        {paginationItems(page, pageCount).map((n, i) =>
          n === null ? (
            <li key={`gap-${i}`} className="text-primary/40 px-1 text-sm" aria-hidden>
              …
            </li>
          ) : (
            <li key={n}>
              {n === page ? (
                <span aria-current="page" className={`${ITEM} bg-primary text-surface`}>
                  {n}
                </span>
              ) : (
                <Link href={blogPageHref(n)} aria-label={`Page ${n}`} className={`${ITEM} text-primary hover:bg-fill`}>
                  {n}
                </Link>
              )}
            </li>
          ),
        )}
      </ol>

      {page < pageCount ? (
        <Link href={blogPageHref(page + 1)} rel="next" className={`${ITEM} bg-fill text-primary hover:bg-primary/10 gap-1`}>
          Next
          <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      ) : (
        <span className={`${ITEM} bg-fill text-primary/35 gap-1`} aria-disabled="true">
          Next
          <ChevronRight className="h-4 w-4" aria-hidden />
        </span>
      )}
    </nav>
  );
}
