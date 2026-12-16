'use client';

import type { ExploreTab } from '@/_components/explore/ExploreTabs';
import { useCart } from '@/contexts/CartContext';
import { AnalyticsEvents, trackEvent } from '@/lib/analytics/events';
import {
  EXPLORE_URL_EVENT,
  readExploreUrl,
  SHOP_PATH,
  writeExploreUrl,
} from '@/lib/explore-url';
import { SHOW_THRIFT_BUDDY } from '@/lib/thrift-buddy';
import { PRODUCT_CATEGORIES } from '@/lib/constants/categories';
import { ChevronDown, Menu, Package, Search, ShoppingBag, X } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';


// Reachable from the menu only - the bar itself keeps to shopping.
const moreLinks = [
  { label: 'How it works', href: '/home#how-it-works' },
  { label: 'Stories', href: '/success-stories' },
  { label: 'Journal', href: '/blogs' },
];

/** Scrolled past this far, the top strip may slide away. */
const STRIP_HIDE_AFTER = 120;

interface HeaderProps {
  /**
   * `fixed` overlays the page, which pads for it (pt-16 md:pt-20). `sticky`
   * takes its own space at the top of the flow.
   */
  position?: 'fixed' | 'sticky';
  /** Skip the scrolled bottom edge when a sticky bar sits right below. */
  seamless?: boolean;
  /** The page shows the phone's bottom bar, which carries the cart. */
  appNav?: boolean;
  /**
   * Search something other than the shop, e.g. videos on /watch: the box
   * shows `query` and hands submits to `onSearch`.
   */
  search?: {
    placeholder: string;
    query: string;
    onSearch: (query: string) => void;
  };
  /**
   * Slide the header up out of view (sticky only). /shop does this once its
   * filter bar, which carries its own search, takes over the top of the screen.
   */
  hidden?: boolean;
}

export default function Header({
  position = 'fixed',
  seamless = false,
  appNav = false,
  search,
  hidden = false,
}: HeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { isInitialized, getTotalItemsCount } = useCart();
  const cartCount = isInitialized ? getTotalItemsCount() : 0;

  const onMarketplace = pathname === SHOP_PATH;
  const searchRef = useRef<HTMLInputElement>(null);
  const [isScrolled, setIsScrolled] = useState(false);
  // Wide screens: the dark top strip slides away while reading down the page
  // and comes back as soon as the shopper scrolls up.
  const [stripHidden, setStripHidden] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const [menuTop, setMenuTop] = useState(0);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [storesTab, setStoresTab] = useState(false);
  // The search bar's "All ▾" category: one category, or '' for everything.
  // Until the shopper changes it, a search keeps whatever categories /shop has.
  const [scope, setScope] = useState('');
  const [scopeTouched, setScopeTouched] = useState(false);

  // Follow the page's own search (back/forward, a cleared field) into the box.
  const [syncedSearch, setSyncedSearch] = useState(search?.query);
  if (search && search.query !== syncedSearch) {
    setSyncedSearch(search.query);
    setQuery(search.query);
  }

  useEffect(() => {
    let lastY = window.scrollY;
    const handleScroll = () => {
      const y = window.scrollY;
      setIsScrolled(y > 10);
      const delta = y - lastY;
      if (y <= STRIP_HIDE_AFTER) setStripHidden(false);
      else if (delta > 6) setStripHidden(true);
      else if (delta < -6) setStripHidden(false);
      if (Math.abs(delta) > 6) lastY = y;
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Mirror the marketplace's ?q= and ?tab= so the search box and the active
  // pill follow back/forward and the page's own filter changes.
  useEffect(() => {
    if (!onMarketplace) return;
    const mirrorUrl = () => {
      const { query, tab, categories } = readExploreUrl();
      setQuery(query);
      setScope(categories.length === 1 ? categories[0] : '');
      setScopeTouched(false);
      setStoresTab(tab === 'stores');
    };
    mirrorUrl();
    window.addEventListener('popstate', mirrorUrl);
    window.addEventListener(EXPLORE_URL_EVENT, mirrorUrl);
    return () => {
      window.removeEventListener('popstate', mirrorUrl);
      window.removeEventListener(EXPLORE_URL_EVENT, mirrorUrl);
    };
  }, [onMarketplace]);

  // A link to #search lands here, ready to type.
  useEffect(() => {
    if (window.location.hash === '#search') searchRef.current?.focus();
  }, [pathname]);

  useEffect(() => {
    if (!isMenuOpen) return;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMenuOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [isMenuOpen]);

  const submitSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = query.trim();
    // GA4 `search`: what shoppers look for (and find nothing for) is the most
    // direct signal of which categories to recruit sellers into.
    if (q.length > 2) {
      trackEvent(AnalyticsEvents.SEARCH, { search_term: q });
    }
    // Drops the phone keyboard so the results are visible.
    (document.activeElement as HTMLElement | null)?.blur();
    setIsMenuOpen(false);
    if (search) {
      search.onSearch(q);
      return;
    }
    if (onMarketplace) {
      const current = readExploreUrl();
      const categories = scopeTouched ? (scope ? [scope] : []) : current.categories;
      writeExploreUrl({ ...current, query: q, categories }, 'push');
      window.scrollTo({ top: 0 });
    } else {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (scope) params.set('category', scope);
      const query = params.toString();
      router.push(query ? `${SHOP_PATH}?${query}` : SHOP_PATH);
    }
  };

  // On the marketplace these links only change the URL's filters, which a
  // same-route <Link> would do without the grid noticing - so they go through
  // writeExploreUrl instead. Modified clicks (new tab) keep the plain link.
  const exploreLink =
    (next: Partial<{ tab: ExploreTab; query: string; categories: string[] }>) =>
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      setIsMenuOpen(false);
      if (!onMarketplace || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      e.preventDefault();
      writeExploreUrl({ ...readExploreUrl(), ...next }, 'push');
      window.scrollTo({ top: 0 });
    };

  const shopActive =
    (onMarketplace && !storesTab) ||
    pathname.startsWith('/thrift/') ||
    pathname.startsWith('/thrift-store/') ||
    pathname.startsWith('/product');
  const storesActive =
    (onMarketplace && storesTab) || pathname.startsWith('/store/');

  const cartLabel =
    cartCount > 0
      ? `Cart, ${cartCount} ${cartCount === 1 ? 'item' : 'items'}`
      : 'Cart';

  return (
    <>
      <header
        ref={headerRef}
        inert={hidden}
        className={`${
          position === 'fixed' ? 'fixed inset-x-0 top-0' : 'sticky top-0'
        } ${hidden ? '-translate-y-full' : ''} ${
          stripHidden ? 'lg:[transform:translateY(-40px)]' : ''
        } bg-surface/95 supports-[backdrop-filter]:bg-surface/90 z-50 border-b backdrop-blur-md backdrop-saturate-[1.8] transition-[translate,transform,border-color] duration-300 ${
          isScrolled && !seamless ? 'border-border' : 'border-transparent'
        }`}
      >
        {/* Top strip, wide screens: where to go. The row below stays for search and cart. */}
        <div className="bg-primary hidden lg:block">
          <div className="mx-auto flex h-10 max-w-[1440px] items-center justify-end gap-1 px-5">
            <nav aria-label="Main" className="flex items-center gap-1">
              <NavPill
                href={SHOP_PATH}
                active={shopActive}
                onClick={exploreLink({ tab: 'products' })}
              >
                Shop
              </NavPill>
              <NavPill
                href={`${SHOP_PATH}?tab=stores`}
                active={storesActive}
                onClick={exploreLink({ tab: 'stores' })}
              >
                Stores
              </NavPill>
              <NavPill href="/requests" prefetch={false} active={pathname.startsWith('/requests') || pathname.startsWith('/request')}>
                Looking for?
              </NavPill>
            </nav>

            <div className="flex items-center gap-1 text-[14px] font-semibold">
              {SHOW_THRIFT_BUDDY && (
                <Link href="/thrift-buddy" className="text-surface/75 hover:text-surface flex h-10 items-center gap-1.5 px-3.5 transition-colors">
                  <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden className="fill-secondary">
                    <path d="M12 2l2 6.5L20.5 10.5 14 12.5 12 19l-2-6.5L3.5 10.5 10 8.5z" />
                    <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />
                  </svg>
                  Ask Thrift Buddy
                </Link>
              )}
              <Link
                href="/track-order"
                aria-current={pathname === '/track-order' ? 'page' : undefined}
                className={`relative flex h-10 items-center gap-1.5 px-3.5 transition-colors after:absolute after:inset-x-3.5 after:bottom-1.5 after:h-0.5 after:rounded-full ${
                  pathname === '/track-order'
                    ? 'text-surface after:bg-surface'
                    : 'text-surface/75 hover:text-surface after:bg-transparent hover:after:bg-surface/40'
                }`}
              >
                <Package className="h-4 w-4" strokeWidth={2} aria-hidden />
                Track order
              </Link>
            </div>
          </div>
        </div>

        <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-2 px-3 sm:px-5 md:h-20 lg:h-[72px] lg:gap-6">
          <Link
            href="/"
            aria-label="Thriftverse home"
            className="flex shrink-0 items-center rounded-full"
          >
            <Image
              src="/images/fav-icon.png"
              alt=""
              width={44}
              height={44}
              priority
              className="h-11 w-11 md:hidden"
            />
            <Image
              src="/images/horizontal-logo.png"
              alt=""
              width={159}
              height={44}
              priority
              className="hidden h-11 w-auto md:block"
            />
          </Link>

          <form
            role="search"
            action={SHOP_PATH}
            method="get"
            onSubmit={submitSearch}
            className="mx-auto min-w-0 max-w-[760px] flex-1"
          >
            <div
              className={`bg-fill text-muted focus-within:ring-primary/20 flex h-11 items-center gap-3 rounded-full pr-1.5 pl-4 focus-within:ring-2 md:h-12 md:pl-5 ${
                search ? '' : 'xl:pl-1.5'
              }`}
            >
              {/* "All ▾": search one category. Wide screens only; not on /watch. */}
              {!search && (
                <label className="bg-surface text-primary relative hidden h-8 max-w-[150px] shrink-0 items-center gap-1 rounded-full pr-2.5 pl-3 text-[13px] font-bold focus-within:ring-2 focus-within:ring-primary/20 xl:flex">
                  <span className="sr-only">Search in</span>
                  {/* The pill shows the chosen label at its own width; the real
                      select sits over it, invisible, for clicks and keyboard. */}
                  <span aria-hidden className="truncate">
                    {scope || 'All'}
                  </span>
                  <ChevronDown className="h-3 w-3 shrink-0" strokeWidth={2.4} aria-hidden />
                  <select
                    name="category"
                    value={scope}
                    onChange={(e) => {
                      const value = e.target.value;
                      setScope(value);
                      setScopeTouched(true);
                      // Picking a category applies it right away.
                      const q = query.trim();
                      if (onMarketplace) {
                        writeExploreUrl(
                          { ...readExploreUrl(), query: q, categories: value ? [value] : [] },
                          'push'
                        );
                        window.scrollTo({ top: 0 });
                      } else {
                        const params = new URLSearchParams();
                        if (q) params.set('q', q);
                        if (value) params.set('category', value);
                        const qs = params.toString();
                        router.push(qs ? `${SHOP_PATH}?${qs}` : SHOP_PATH);
                      }
                    }}
                    className="absolute inset-0 cursor-pointer appearance-none opacity-0"
                  >
                    <option value="">All</option>
                    {PRODUCT_CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="flex min-w-0 flex-1 items-center gap-3">
                {/* Phones only: from md the round button on the right does this. */}
                <Search className="h-[18px] w-[18px] shrink-0 md:hidden" strokeWidth={2.2} aria-hidden />
                <span className="sr-only">{search ? 'Search videos' : 'Search Thriftverse'}</span>
                <input
                  ref={searchRef}
                  type="search"
                  name="q"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={search?.placeholder ?? 'Search for denim, Dr. Martens, kurtas, books…'}
                  enterKeyHint="search"
                  autoComplete="off"
                  className="text-primary placeholder:text-muted min-w-0 flex-1 bg-transparent text-base outline-none"
                />
              </label>
              {/* Keyword search on the left, the assistant one tap away. */}
              {SHOW_THRIFT_BUDDY && (
                <Link
                  href="/thrift-buddy"
                  aria-label="Ask Thrift Buddy"
                  className="bg-surface text-primary flex h-9 w-9 shrink-0 items-center justify-center rounded-full md:h-[38px] md:w-[38px] lg:hidden"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden className="fill-secondary">
                    <path d="M12 2l2 6.5L20.5 10.5 14 12.5 12 19l-2-6.5L3.5 10.5 10 8.5z" />
                    <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />
                  </svg>
                </Link>
              )}
              <button
                type="submit"
                aria-label="Search"
                className="bg-primary text-surface hidden h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full md:flex"
              >
                <Search className="h-4 w-4" strokeWidth={2.4} aria-hidden />
              </button>
            </div>
          </form>

          <nav aria-label="Utility" className="flex shrink-0 items-center gap-1">
            <Link
              href="/start-selling"
              className="border-border text-primary hover:bg-fill mx-1 hidden h-11 items-center rounded-full border px-5 text-[15px] font-semibold transition-colors md:flex"
            >
              Sell
            </Link>
            <Link
              href="/cart"
              aria-label={cartLabel}
              className={`relative h-11 w-11 ${appNav ? 'hidden lg:flex' : 'flex'} items-center justify-center rounded-full transition-colors md:h-12 md:w-12 ${
                pathname === '/cart' ? 'bg-primary text-surface' : 'text-primary hover:bg-fill'
              }`}
            >
              <ShoppingBag className="h-6 w-6" strokeWidth={2} aria-hidden />
              {cartCount > 0 && (
                <span
                  aria-hidden
                  className="bg-secondary text-primary absolute top-1 right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[11px] font-extrabold tabular-nums"
                >
                  {cartCount > 9 ? '9+' : cartCount}
                </span>
              )}
            </Link>
            <button
              type="button"
              onClick={() => {
                setMenuTop(headerRef.current?.getBoundingClientRect().bottom ?? 0);
                setIsMenuOpen((open) => !open);
              }}
              aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={isMenuOpen}
              aria-controls="site-menu"
              className="text-primary hover:bg-fill flex h-11 w-11 cursor-pointer items-center justify-center rounded-full transition-colors md:h-12 md:w-12 lg:hidden"
            >
              {isMenuOpen ? (
                <X className="h-6 w-6" strokeWidth={2} />
              ) : (
                <Menu className="h-6 w-6" strokeWidth={2} />
              )}
            </button>
          </nav>
        </div>

      </header>

      {/* Outside the header on purpose: its backdrop blur would otherwise become the
          containing block for this fixed menu and squash it to the header's height. */}
      {isMenuOpen && (
        <div
          id="site-menu"
          style={{ top: menuTop }}
          className="fixed inset-x-0 bottom-0 z-50 lg:hidden"
        >
          <div
            aria-hidden
            className="bg-primary/30 absolute inset-0"
            onClick={() => setIsMenuOpen(false)}
          />
          <nav
            aria-label="Menu"
            className="bg-surface border-border animate-fade-up relative max-h-full overflow-y-auto rounded-b-3xl border-b px-3 pt-2 pb-5 sm:px-5"
          >
            <Link
              href="/requests?post=1"
              prefetch={false}
              onClick={() => setIsMenuOpen(false)}
              className="bg-tint-butter mb-2 flex items-center gap-3 rounded-2xl px-4 py-3"
            >
              <Search className="h-5 w-5 shrink-0" strokeWidth={2} aria-hidden />
              <span className="min-w-0">
                <b className="block text-[15px]">Can&apos;t find it?</b>
                <span className="text-primary/75 text-[13px]">Tell sellers what you want</span>
              </span>
            </Link>
            <MenuLink
              href="/"
              active={pathname === '/'}
              onClick={() => setIsMenuOpen(false)}
            >
              Home
            </MenuLink>
            <MenuLink
              href={SHOP_PATH}
              active={shopActive}
              onClick={exploreLink({ tab: 'products' })}
            >
              Shop
            </MenuLink>
            <MenuLink
              href={`${SHOP_PATH}?tab=stores`}
              active={storesActive}
              onClick={exploreLink({ tab: 'stores' })}
            >
              Stores
            </MenuLink>
            <MenuLink
              href="/requests"
              prefetch={false}
              active={pathname.startsWith('/request')}
              onClick={() => setIsMenuOpen(false)}
            >
              Looking for?
            </MenuLink>
            <MenuLink
              href="/track-order"
              active={pathname === '/track-order'}
              onClick={() => setIsMenuOpen(false)}
            >
              Track order
            </MenuLink>
            {SHOW_THRIFT_BUDDY && (
              <MenuLink
                href="/thrift-buddy"
                active={pathname === '/thrift-buddy'}
                onClick={() => setIsMenuOpen(false)}
              >
                Thrift Buddy
              </MenuLink>
            )}

            <div className="border-border mt-2 border-t pt-2">
              {moreLinks.map((link) => (
                <MenuLink
                  key={link.href}
                  href={link.href}
                  active={pathname === link.href}
                  onClick={() => setIsMenuOpen(false)}
                  quiet
                >
                  {link.label}
                </MenuLink>
              ))}
            </div>

            <Link
              href="/start-selling"
              onClick={() => setIsMenuOpen(false)}
              className="bg-primary text-surface mt-4 flex h-12 items-center justify-center rounded-full text-[15px] font-semibold md:hidden"
            >
              Sell on Thriftverse
            </Link>
          </nav>
        </div>
      )}
    </>
  );
}

interface NavLinkProps {
  href: string;
  active: boolean;
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  /** Set false for routes that are costly to warm; every page shows this nav. */
  prefetch?: boolean;
  children: React.ReactNode;
}

function NavPill({ href, active, onClick, prefetch, children }: NavLinkProps) {
  return (
    <Link
      href={href}
      prefetch={prefetch}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`relative flex h-10 items-center px-3.5 text-[14px] font-semibold transition-colors after:absolute after:inset-x-3.5 after:bottom-1.5 after:h-0.5 after:rounded-full ${
        active
          ? 'text-surface after:bg-surface'
          : 'text-surface/75 hover:text-surface after:bg-transparent hover:after:bg-surface/40'
      }`}
    >
      {children}
    </Link>
  );
}

function MenuLink({
  href,
  active,
  onClick,
  prefetch,
  quiet = false,
  children,
}: NavLinkProps & { quiet?: boolean }) {
  return (
    <Link
      href={href}
      prefetch={prefetch}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`flex h-12 items-center rounded-2xl px-4 transition-colors ${
        quiet ? 'text-[15px] font-medium' : 'text-base font-semibold'
      } ${active ? 'bg-fill text-primary' : 'text-primary hover:bg-fill'}`}
    >
      {children}
    </Link>
  );
}
