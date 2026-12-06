'use client';

import { Fragment, useLayoutEffect, useMemo, useRef, useState } from 'react';

export interface MasonryItem {
  key: string;
  /** Expected height in card widths - picks the column, nothing is measured. */
  height: number;
  node: React.ReactNode;
}

// Columns hold at least 220px plus the 16px gutter, capped at `maxColumns` (six by default).
const MIN_COLUMN = 220;
const GUTTER = 16;

function columnsFor(width: number, maxColumns: number) {
  if (width < 600) return 2;
  return Math.max(2, Math.min(maxColumns, Math.floor((width + GUTTER) / (MIN_COLUMN + GUTTER))));
}

/**
 * Pin-board layout. Each item goes to the shortest column, in order, so more
 * items appended by the infinite scroll only extend the columns - CSS columns
 * would rebalance and move every card already on screen.
 *
 * The column count needs the container width, which the server does not have:
 * the first render uses CSS columns so the full grid is in the HTML, then
 * switches to the stable layout once measured. Only a full page load shows
 * that switch.
 */
export default function Masonry({
  items,
  maxColumns = 6,
}: {
  items: MasonryItem[];
  maxColumns?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [columnCount, setColumnCount] = useState<number | null>(null);

  // A layout effect, so a grid mounted by client navigation (coming back to
  // the feed) is measured before it paints and never shows the fallback.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setColumnCount(columnsFor(el.clientWidth, maxColumns));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [maxColumns]);

  const columns = useMemo(() => {
    if (!columnCount) return null;
    const cols = Array.from({ length: columnCount }, () => ({
      height: 0,
      items: [] as MasonryItem[],
    }));
    for (const item of items) {
      const shortest = cols.reduce((a, b) => (b.height < a.height ? b : a));
      shortest.items.push(item);
      shortest.height += item.height;
    }
    return cols;
  }, [items, columnCount]);

  return (
    <div ref={ref}>
      {columns ? (
        <div className="flex gap-2.5 sm:gap-4">
          {columns.map((col, i) => (
            <div key={i} className="flex min-w-0 flex-1 flex-col gap-4 sm:gap-6">
              {col.items.map((item) => (
                <Fragment key={item.key}>{item.node}</Fragment>
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div
          className="columns-2 gap-x-2.5 sm:[columns:var(--mc)_220px] sm:gap-x-4"
          style={{ '--mc': maxColumns } as React.CSSProperties}
        >
          {items.map((item) => (
            <div key={item.key} className="mb-4 break-inside-avoid sm:mb-6">
              {item.node}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
