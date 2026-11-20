import type { MasonryItem } from '@/_components/common/Masonry';

// Mixed photo shapes so a row of skeletons reads like the pin-board it becomes.
const SKELETON_RATIOS = [3 / 4, 1, 4 / 5, 2 / 3, 5 / 6, 3 / 4];

/** Placeholder in the exact shape of a ProductCard: photo, title, meta line. */
export default function ProductCardSkeleton({ ratio = 3 / 4 }: { ratio?: number }) {
  return (
    <div aria-hidden className="flex flex-col gap-1.5 sm:gap-2">
      <div className="bg-fill animate-pulse rounded-2xl" style={{ aspectRatio: ratio }} />
      <div className="flex flex-col gap-1.5 px-0.5 sm:px-1">
        <span className="bg-fill block h-3.5 w-4/5 animate-pulse rounded-full" />
        <span className="bg-fill block h-3 w-1/2 animate-pulse rounded-full" />
      </div>
    </div>
  );
}

/** Skeleton cards to append to a Masonry feed while more products load. */
export function skeletonItems(count: number): MasonryItem[] {
  return Array.from({ length: count }, (_, i) => {
    const ratio = SKELETON_RATIOS[i % SKELETON_RATIOS.length];
    return {
      key: `skeleton-${i}`,
      height: 1 / ratio + 0.22,
      node: <ProductCardSkeleton ratio={ratio} />,
    };
  });
}
