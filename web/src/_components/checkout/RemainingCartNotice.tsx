'use client';

import { useCart } from '@/contexts/CartContext';
import Link from 'next/link';

/** After an order: other stores' pieces are still waiting to be checked out. */
export default function RemainingCartNotice() {
  const { isInitialized, getTotalItemsCount } = useCart();
  const count = isInitialized ? getTotalItemsCount() : 0;
  if (count === 0) return null;

  return (
    <div className="bg-tint-butter flex flex-wrap items-center justify-between gap-3 rounded-3xl px-5 py-4 text-sm">
      <span>
        You still have <b>{count} {count === 1 ? 'piece' : 'pieces'}</b> from another store in your cart.
      </span>
      <Link href="/cart" className="bg-primary text-surface flex h-10 items-center rounded-full px-4 font-semibold">
        Go to cart
      </Link>
    </div>
  );
}
