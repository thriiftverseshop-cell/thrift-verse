import { getSeoCatalogue } from '@/actions/catalogue';
import StoreCard from '@/_components/StoreCard';
import { STORE_GRID } from '@/lib/card-layout';
import { NEPAL_CITIES } from '@/lib/seo/locations';
import { SITE_URL } from '@/lib/seo/site';
import { getStorefrontUrl } from '@/utils/domainHelpers';
import { formatStoreUrl } from '@/utils/storeHelpers';
import { Search, ShoppingBag } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

/** Edits needed to turn one string into the other, for "did you mean". */
function distance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length];
}

const NAV = 'flex h-12 items-center rounded-full px-[18px] font-semibold';

/**
 * A store address that doesn't exist. It is served on that address, where "/" is
 * the missing store itself, so every link to the marketplace is absolute.
 */
export default async function StoreNotFound({ username }: { username: string }) {
  const { products, stores, storeCity } = await getSeoCatalogue().catch(() => ({
    products: [],
    stores: [],
    storeCity: {} as Record<string, string>,
  }));
  const cityName = new Map(NEPAL_CITIES.map((city) => [city.slug, city.name]));

  const covers = new Map<string, string[]>();
  const counts = new Map<string, number>();
  for (const product of products) {
    counts.set(product.store_id, (counts.get(product.store_id) ?? 0) + 1);
    const list = covers.get(product.store_id) ?? [];
    if (product.cover_image && list.length < 3) list.push(product.cover_image);
    covers.set(product.store_id, list);
  }

  const wanted = username.toLowerCase();
  const similar = stores
    .map((store) => ({ store, score: distance(wanted, store.store_username.toLowerCase()) }))
    .filter(({ store, score }) => score <= 3 || store.store_username.includes(wanted))
    .sort((a, b) => a.score - b.score)
    .slice(0, 2)
    .map(({ store }) => store);
  const suggested = [...stores]
    .sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0))
    .slice(0, 3);

  return (
    <div className="bg-background text-primary min-h-screen">
      <header className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-2 px-3 py-3.5 sm:px-5">
        <a href={SITE_URL} aria-label="Thriftverse home" className="mr-2 shrink-0 rounded-full">
          <Image src="/images/horizontal-logo.png" alt="" width={159} height={44} className="h-11 w-auto" />
        </a>
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          <a href={`${SITE_URL}/shop`} className={NAV}>Shop</a>
          <a href={`${SITE_URL}/watch`} className={NAV}>Watch</a>
          <a href={`${SITE_URL}/shop?tab=stores`} className={NAV}>Stores</a>
        </nav>
        <span className="flex-1" />
        <Link href="/track-order" className={`${NAV} hidden sm:flex`}>Track order</Link>
        <Link href="/cart" aria-label="Cart" className="flex h-12 w-12 items-center justify-center rounded-full">
          <ShoppingBag className="h-6 w-6" strokeWidth={2} aria-hidden />
        </Link>
      </header>

      <main className="mx-auto flex max-w-[760px] flex-col items-center gap-4 px-6 pt-6 pb-10 text-center sm:pt-8">
        <svg width="220" height="180" viewBox="0 0 220 180" fill="none" aria-hidden className="h-[150px] w-auto sm:h-[180px]">
          <rect x="20" y="20" width="180" height="150" rx="40" className="fill-tint-lilac" />
          <path d="M60 70h100l-8-26H68z" className="fill-surface stroke-primary" strokeWidth="4" strokeLinejoin="round" />
          <path d="M60 70c0 9 7 15 16 15s17-6 17-15c0 9 8 15 17 15s17-6 17-15c0 9 8 15 17 15s16-6 16-15" className="fill-tint-peach stroke-primary" strokeWidth="4" strokeLinejoin="round" />
          <path d="M68 85v55h84V85" className="fill-surface stroke-primary" strokeWidth="4" strokeLinejoin="round" />
          <path d="M100 140v-30h20v30" className="stroke-primary" strokeWidth="4" strokeLinejoin="round" />
          <circle cx="172" cy="48" r="22" className="fill-primary" />
          <path d="M165 42a7 7 0 1 1 10 6c-2 1-3 3-3 5" className="stroke-surface" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="172" cy="60" r="2.2" className="fill-surface" />
        </svg>

        <h1 className="mt-2 text-[30px] leading-[1.1] font-extrabold tracking-[-0.035em] sm:text-[38px]">
          We couldn’t find this store
        </h1>
        <p className="text-muted max-w-[520px] text-base leading-[1.6]">
          <b className="text-primary break-all">{formatStoreUrl(username, { withProtocol: false })}</b>{' '}
          doesn’t exist. The link may have a typo, or the store may have changed its name or closed.
        </p>

        <form role="search" action={`${SITE_URL}/shop`} method="get" className="mt-2 w-full max-w-[520px]">
          <input type="hidden" name="tab" value="stores" />
          <label className="bg-fill text-muted flex h-[52px] items-center gap-3 rounded-full pr-1.5 pl-5">
            <Search className="h-[18px] w-[18px] shrink-0" strokeWidth={2.2} aria-hidden />
            <span className="sr-only">Search stores</span>
            <input
              type="search"
              name="q"
              defaultValue={username}
              className="text-primary min-w-0 flex-1 bg-transparent text-base outline-none"
            />
            <button type="submit" className="bg-primary text-surface h-10 shrink-0 cursor-pointer rounded-full px-[18px] text-sm font-semibold">
              Search stores
            </button>
          </label>
        </form>

        {similar.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
            <span className="text-muted">Did you mean</span>
            {similar.map((store) => (
              <a
                key={store.id}
                href={getStorefrontUrl(store.store_username)}
                className="border-line inline-flex h-9 items-center gap-2 rounded-full border px-3.5 font-semibold"
              >
                {store.name}
              </a>
            ))}
          </div>
        )}

        <div className="mt-2 flex flex-wrap justify-center gap-2.5">
          <a href={`${SITE_URL}/shop?tab=stores`} className="bg-primary text-surface inline-flex h-[50px] items-center rounded-full px-6 font-bold">
            Browse all stores
          </a>
          <a href={SITE_URL} className="bg-fill inline-flex h-[50px] items-center rounded-full px-6 font-bold">
            Go to homepage
          </a>
        </div>

        <div className="bg-tint-butter mt-4 flex w-full flex-wrap items-center justify-between gap-3 rounded-3xl px-[22px] py-[18px] text-left">
          <span className="flex-[1_1_300px] text-sm leading-normal">
            <b>Want this name for your store?</b> Open your store in the Thriftverse app and choose
            “{username}” as your link, if it’s still free.
          </span>
          <a href={`${SITE_URL}/qr-redirect`} className="bg-primary text-surface inline-flex h-11 items-center rounded-full px-[18px] text-sm font-semibold">
            Get the app
          </a>
        </div>
      </main>

      {suggested.length > 0 && (
        <section className="px-3 pt-4 pb-14 sm:px-5">
          <h2 className="mb-[18px] text-center text-[22px] font-extrabold tracking-[-0.02em]">Stores you might like</h2>
          <div className={`mx-auto max-w-[1120px] ${STORE_GRID}`}>
            {suggested.map((store) => (
              <StoreCard
                key={store.id}
                profile={store}
                covers={covers.get(store.id)}
                itemCount={counts.get(store.id) ?? 0}
                location={cityName.get(storeCity[store.id]) ?? null}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
