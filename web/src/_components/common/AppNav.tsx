'use client';

import { useCart } from '@/contexts/CartContext';
import { ShoppingBag } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

interface AppNavProps {
  /** The tab for this page, if it is one of them. */
  active?: 'home' | 'shop' | 'watch';
  /** Light on the shop pages; dark under the full-screen videos. */
  tone?: 'light' | 'dark';
  className?: string;
}

const ITEM = 'flex h-14 flex-col items-center justify-center gap-[3px] text-[11px]';

/**
 * The phone's bottom bar: Home, Shop, Watch, Cart. It carries the cart, so a
 * page that shows it hides the header's cart on phones (Header's `appNav`).
 */
export default function AppNav({ active, tone = 'light', className = '' }: AppNavProps) {
  const pathname = usePathname();
  const { isInitialized, getTotalItemsCount } = useCart();
  const cartCount = isInitialized ? getTotalItemsCount() : 0;
  const dark = tone === 'dark';
  const idle = dark ? 'text-surface/70' : 'text-muted';
  const on = `font-bold ${dark ? 'text-surface' : 'text-primary'}`;

  return (
    <nav
      aria-label="App"
      className={`grid h-[72px] grid-cols-4 items-center pb-[env(safe-area-inset-bottom)] ${
        dark ? 'bg-primary text-surface' : 'bg-surface border-border border-t'
      } ${className}`}
    >
      <Link href="/" aria-current={active === 'home' ? 'page' : undefined} className={`${ITEM} ${active === 'home' ? on : idle}`}>
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
          <path
            d="M4 11l8-7 8 7v9H4z"
            className={active === 'home' ? 'fill-current' : 'fill-none stroke-current'}
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
        Home
      </Link>
      <Link href="/shop" aria-current={active === 'shop' ? 'page' : undefined} className={`${ITEM} ${active === 'shop' ? on : idle}`}>
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
          <circle
            cx="12"
            cy="12"
            r="8.5"
            className={active === 'shop' ? 'fill-current' : 'fill-none stroke-current'}
            strokeWidth="2"
          />
          <path
            d="M15 9l-2 4-4 2 2-4z"
            className={active === 'shop' ? (dark ? 'fill-primary' : 'fill-surface') : 'fill-none stroke-current'}
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
        Shop
      </Link>
      <Link href="/watch" aria-current={active === 'watch' ? 'page' : undefined} className={`${ITEM} ${active === 'watch' ? on : idle}`}>
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
          {active === 'watch' ? (
            <>
              <rect x="5" y="3" width="14" height="18" rx="3" className={dark ? 'fill-surface' : 'fill-primary'} />
              <path d="M10 9v6l5-3z" className={dark ? 'fill-primary' : 'fill-surface'} />
            </>
          ) : (
            <>
              <rect x="5" y="3" width="14" height="18" rx="3" className="fill-none stroke-current" strokeWidth="2" />
              <path d="M10 9v6l5-3z" className="fill-none stroke-current" strokeWidth="2" strokeLinejoin="round" />
            </>
          )}
        </svg>
        Watch
      </Link>
      <Link
        href="/cart"
        aria-label={cartCount > 0 ? `Cart, ${cartCount} ${cartCount === 1 ? 'item' : 'items'}` : 'Cart'}
        className={`${ITEM} ${pathname === '/cart' ? on : idle}`}
      >
        <span className="relative">
          <ShoppingBag className="h-6 w-6" strokeWidth={2} aria-hidden />
          {cartCount > 0 && (
            <span
              aria-hidden
              className="bg-secondary text-primary absolute -top-1.5 -right-2 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[11px] font-extrabold"
            >
              {cartCount > 9 ? '9+' : cartCount}
            </span>
          )}
        </span>
        Cart
      </Link>
    </nav>
  );
}
