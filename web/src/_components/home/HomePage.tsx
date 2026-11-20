import AppNav from '@/_components/common/AppNav';
import Header from '@/_components/common/Header';
import Footer from '@/_components/landing/Footer';
import FaqAccordion from '@/_components/seo/FaqAccordion';
import JsonLd from '@/_components/seo/JsonLd';
import StoreCard from '@/_components/StoreCard';
import { blogs } from '@/data/blogs';
import { CATEGORY_ICONS } from '@/lib/category-icons';
import type { CatalogueProduct, SeoCatalogue } from '@/lib/seo/catalogue-types';
import { cityStats } from '@/lib/seo/landing';
import { NEPAL_CITIES } from '@/lib/seo/locations';
import { buildFaqSchema, buildProductItemListSchema } from '@/lib/seo/schemas';
import { getOriginalPrice } from '@/utils/formatPrice';
import { ArrowUpRight, BookOpen, MapPin, Tag } from 'lucide-react';
import Link from 'next/link';
import HomeReels from './HomeReels';
import LiveTicker from './LiveTicker';
import { CoinStack, DropsArt, FreshArt, HeroArt, StoresArt, TileArt, TileGo, VideoArt } from './HomeArt';
import RailCard from './RailCard';
import Reveal from './Reveal';

const SHOW_THRIFT_BUDDY =
  process.env.NEXT_PUBLIC_ENABLE_THRIFT_BUDDY === 'true';
const BUDDY_HREF = '/thrift-buddy';
const APP_STORE_URL = 'https://apps.apple.com/np/app/thriftverse/id6758267809';
const PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.thriftverse.app';

const TINTS = [
  'bg-tint-rose',
  'bg-tint-sky',
  'bg-tint-peach',
  'bg-tint-lilac',
  'bg-tint-sage',
  'bg-tint-butter',
  'bg-tint-slate',
  'bg-tint-sand',
];

// The categories a fashion-only shopper already expects; everything else goes
// in the "Beyond fashion" rail.
const FASHION = new Set(['Clothing', 'Shoes', 'Bags', 'Accessories & Jewelry']);

const BUDGETS = [
  { pre: 'Under', label: 'NPR 500', href: '/shop?max=500' },
  { pre: 'Under', label: 'NPR 1,000', href: '/shop?max=1000' },
  { pre: 'Under', label: 'NPR 2,500', href: '/shop?max=2500' },
  { pre: 'Treat yourself', label: 'NPR 2,500+', href: '/shop?min=2500' },
];

const BUDGET_TINTS = ['bg-tint-sage', 'bg-tint-sky', 'bg-tint-butter', 'bg-primary text-surface'];

const TRUST = [
  {
    title: 'Reviewed stores',
    text: 'Every seller is checked before going live.',
    d: 'M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6zM9 12l2 2 4-4',
    tint: 'bg-tint-sage',
  },
  {
    title: 'Pay on delivery',
    text: 'Cash on delivery, or eSewa at checkout.',
    d: 'M3 6h18v13H3zM3 10h18',
    tint: 'bg-tint-sky',
  },
  {
    title: 'Tracked by NCM',
    text: 'Delivery to every district, with a tracking code.',
    d: 'M3 6h11v10H3zM14 10h4l3 3v3h-7',
    tint: 'bg-tint-butter',
  },
  {
    title: 'Thriftverse Guarantee',
    text: 'Refund if it isn’t as described.',
    d: 'M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4',
    tint: 'bg-tint-lilac',
  },
];

export const HOME_FAQS = [
  {
    question: 'What is the best online thrift store in Nepal?',
    answer:
      'Thriftverse is a marketplace rather than a single shop: hundreds of independent Nepali thrift sellers each run their own storefront on it, so you browse every seller’s stock in one place. Payment is by eSewa or cash on delivery and NCM delivers nationwide.',
  },
  {
    question: 'Where can I buy thrift clothes online in Nepal?',
    answer:
      'On Thriftverse you can buy preloved clothes from verified sellers in Kathmandu, Lalitpur, Bhaktapur, Pokhara, Butwal, Chitwan, Biratnagar and more. Every listing shows real photographs of the actual item along with condition notes.',
  },
  {
    question: 'How much do thrift clothes cost in Nepal?',
    answer:
      'Most preloved clothing on Thriftverse costs between NPR 300 and NPR 1,500. Branded jackets, denim and genuine vintage typically run NPR 1,500 to NPR 4,000 depending on the label and its condition.',
  },
  {
    question: 'How does delivery work?',
    answer:
      'Every order ships through NCM, which covers all of Nepal. Inside Kathmandu Valley that is usually 1-2 days; most other cities are 2-4 days. You get a tracking code by email as soon as the seller drops the parcel.',
  },
  {
    question: 'How do I sell my clothes on Thriftverse?',
    answer:
      'Download the Thriftverse app and open a store for free. You get your own address at yourname.thriftverse.shop. There is no listing fee and no monthly fee. Thriftverse takes a small commission only when an item sells.',
  },
  {
    question: 'Is buying secondhand clothes online in Nepal safe?',
    answer:
      'Seller stores are reviewed before they are listed, payment runs through eSewa or cash on delivery rather than direct bank transfers, and every order is tracked end to end. Return windows are category-specific and published on the refund policy page.',
  },
];

const H2 = 'text-xl font-extrabold tracking-[-0.03em] sm:text-[28px]';
const SECTION = 'mt-10 sm:mt-16';
const QUIET_PILL =
  'bg-fill hover:bg-primary/10 inline-flex h-10 shrink-0 items-center rounded-full px-4 text-sm font-bold';

function Sparkle({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className={`fill-secondary shrink-0 ${className}`}
    >
      <path d="M12 2l2 6.5L20.5 10.5 14 12.5 12 19l-2-6.5L3.5 10.5 10 8.5z" />
      <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />
    </svg>
  );
}

function SectionHead({
  id,
  title,
  sub,
  href,
  cta = 'See all',
}: {
  id: string;
  title: string;
  sub?: string;
  href?: string;
  cta?: string;
}) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3 sm:mb-[18px]">
      <div className="min-w-0">
        <h2 id={id} className={H2}>
          {title}
        </h2>
        {sub && <p className="text-muted mt-1 text-[13px] sm:text-sm">{sub}</p>}
      </div>
      {href && (
        <Link href={href} className={QUIET_PILL}>
          {cta}
        </Link>
      )}
    </div>
  );
}

const savingOf = (product: CatalogueProduct) => {
  const original = getOriginalPrice(product.details, product.price);
  return original ? 1 - product.price / original : 0;
};

const newestFirst = (a: CatalogueProduct, b: CatalogueProduct) =>
  b.created_at.localeCompare(a.created_at);

interface HomePageProps {
  catalogue: SeoCatalogue;
  /** Admin-managed category names, in the admin's order. */
  categories: string[];
}

/**
 * The homepage at '/': the canvas's "0 · Home". Everything on it comes from the
 * day-cached catalogue snapshot, except the videos, which load in the browser.
 * The marketplace feed itself lives at /shop.
 */
export default function HomePage({ catalogue, categories }: HomePageProps) {
  const { products, stores, storeCity } = catalogue;
  const stats = cityStats(catalogue);
  const cityName = new Map(NEPAL_CITIES.map((city) => [city.slug, city.name]));
  const cityOf = (product: CatalogueProduct) => {
    const slug = storeCity[product.store_id];
    return slug ? (cityName.get(slug) ?? null) : null;
  };

  const cities = NEPAL_CITIES.map((city) => ({
    ...city,
    count: stats[city.slug].productCount,
  }))
    .filter((city) => city.count > 0)
    .sort((a, b) => b.count - a.count);

  const countByCategory = new Map<string, number>();
  for (const product of products) {
    countByCategory.set(
      product.category,
      (countByCategory.get(product.category) ?? 0) + 1
    );
  }
  const categoryTiles = categories.map((name, i) => ({
    name,
    count: countByCategory.get(name) ?? 0,
    Icon: CATEGORY_ICONS[name] ?? Tag,
    tint: TINTS[i % TINTS.length],
  }));

  // The headline figure ignores savings above 90%: those are almost always a
  // mistyped original price, and "99% below original" reads as a scam.
  const maxSaving = Math.round(
    Math.max(0, ...products.map(savingOf).filter((saving) => saving <= 0.9)) *
      100
  );

  const newest = [...products].sort(newestFirst);
  const rails = [
    {
      id: 'new-h',
      title: 'Just dropped',
      sub: 'Newest listings across every store.',
      href: '/shop',
      items: newest.slice(0, 10),
    },
    {
      id: 'drops-h',
      title: 'Biggest price drops',
      sub: 'The furthest below their original price.',
      href: '/shop?sort=saving',
      items: products
        .filter((p) => savingOf(p) >= 0.1)
        .sort((a, b) => savingOf(b) - savingOf(a))
        .slice(0, 10),
    },
    {
      id: 'beyond-h',
      title: 'Beyond fashion',
      sub: 'Home, kitchen, books and electronics, pre-loved.',
      href: '/shop',
      items: newest.filter((p) => !FASHION.has(p.category)).slice(0, 10),
    },
  ].filter((rail) => rail.items.length >= 4);

  // Stores with the fullest photo mosaics first.
  const storeListings = new Map<string, { covers: string[]; count: number }>();
  for (const product of products) {
    const entry = storeListings.get(product.store_id) ?? {
      covers: [],
      count: 0,
    };
    entry.count += 1;
    if (product.cover_image && entry.covers.length < 3)
      entry.covers.push(product.cover_image);
    storeListings.set(product.store_id, entry);
  }
  const featuredStores = stores
    .filter((store) => (storeListings.get(store.id)?.covers.length ?? 0) > 0)
    .sort(
      (a, b) =>
        (storeListings.get(b.id)?.covers.length ?? 0) -
          (storeListings.get(a.id)?.covers.length ?? 0) ||
        (storeListings.get(b.id)?.count ?? 0) -
          (storeListings.get(a.id)?.count ?? 0)
    )
    .slice(0, 3);

  const tickerItems = newest
    .filter((p) => p.cover_image)
    .slice(0, 12)
    .map((product) => ({ product, city: cityOf(product) }));

  const guides = blogs
    .filter((blog) => blog.category === 'Buyer Guide')
    .slice(0, 4);

  const tile =
    'group relative flex min-h-[132px] flex-col justify-between gap-4 rounded-[20px] p-4 transition-transform duration-300 hover:-translate-y-1 sm:min-h-[210px] sm:rounded-[28px] sm:p-6';
  const tileEyebrow =
    'text-[10px] font-extrabold tracking-[0.08em] uppercase sm:text-xs';
  const tileTitle =
    'block text-base leading-[1.15] font-bold tracking-[-0.03em] sm:text-[26px] sm:leading-[1.1]';

  return (
    <div className="bg-background text-primary min-h-screen pb-[calc(72px+env(safe-area-inset-bottom))] lg:pb-0">
      <JsonLd
        data={[
          buildFaqSchema(HOME_FAQS),
          buildProductItemListSchema(
            rails.flatMap((rail) => rail.items),
            'Thrift products available in Nepal'
          ),
        ]}
      />
      <Header position="sticky" appNav />

      <main className="mx-auto max-w-[1280px] px-3 pt-2 sm:px-5">
        {/* Highlights */}
        <section
          aria-label="Highlights"
          className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4"
        >
          <div className="bg-tint-peach relative isolate col-span-2 flex flex-col justify-between gap-4 overflow-hidden rounded-[26px] p-5 sm:gap-5 sm:rounded-[32px] sm:p-10 lg:row-span-2">
            <div
              aria-hidden
              className="pointer-events-none absolute top-8 right-6 hidden h-[250px] w-[190px] xl:block"
            >
              <HeroArt />
            </div>
            <span className="bg-surface inline-flex h-7 items-center gap-2 self-start rounded-full px-2.5 text-xs font-bold sm:h-8 sm:px-3 sm:text-[13px]">
              <span
                aria-hidden
                className="bg-deal animate-soft-pulse h-2 w-2 rounded-full"
              />
              {products.length} pieces live right now
            </span>
            <div>
              <h1 className="text-[34px] leading-none font-extrabold tracking-[-0.045em] sm:text-[clamp(40px,4.6vw,64px)]">
                Pre-loved.
                <br className="hidden sm:block" /> One of one.
                <br className="hidden sm:block" /> All of Nepal.
              </h1>
              <p className="mt-3 max-w-[440px] text-[15px] leading-[1.55] sm:mt-3.5 sm:text-base">
                Nepal’s online thrift store: clothes, books, home, electronics
                and more from verified independent sellers. Order as a guest,
                pay on delivery.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 sm:gap-2.5">
              <Link
                href="/shop"
                className="bg-primary text-surface inline-flex h-[46px] flex-1 items-center justify-center rounded-full px-6 font-bold whitespace-nowrap transition-transform duration-200 hover:-translate-y-0.5 active:scale-95 sm:h-[52px] sm:flex-none"
              >
                <span className="sm:hidden">Explore</span>
                <span className="hidden sm:inline">Start exploring</span>
              </Link>
              {SHOW_THRIFT_BUDDY && (
                <Link
                  href={BUDDY_HREF}
                  className="bg-surface inline-flex h-[46px] flex-1 items-center justify-center gap-2 rounded-full px-5 font-bold whitespace-nowrap sm:h-[52px] sm:flex-none"
                >
                  <Sparkle className="h-[18px] w-[18px]" />
                  <span className="sm:hidden">Ask Buddy</span>
                  <span className="hidden sm:inline">Ask Thrift Buddy</span>
                </Link>
              )}
            </div>
          </div>

          <Link href="/shop" className={`bg-tint-sky ${tile}`}>
            <TileGo />
            <TileArt>
              <FreshArt />
            </TileArt>
            <span className={tileEyebrow}>Fresh drops</span>
            <span>
              <b className={tileTitle}>Just listed</b>
              <span className="text-[13px] sm:text-sm">Newest pieces first</span>
            </span>
          </Link>
          {maxSaving >= 10 ? (
            <Link href="/shop?sort=saving" className={`bg-tint-butter ${tile}`}>
              <TileGo />
              <TileArt>
                <DropsArt />
              </TileArt>
              <span className={tileEyebrow}>Price drops</span>
              <span>
                <b className={tileTitle}>Up to {maxSaving}% below original</b>
                <span className="text-[13px] sm:text-sm">Biggest savings first</span>
              </span>
            </Link>
          ) : (
            <Link href="/shop?max=1000" className={`bg-tint-butter ${tile}`}>
              <TileGo />
              <TileArt>
                <DropsArt />
              </TileArt>
              <span className={tileEyebrow}>Small budget</span>
              <span>
                <b className={tileTitle}>Under NPR 1,000</b>
                <span className="text-[13px] sm:text-sm">Cheapest finds</span>
              </span>
            </Link>
          )}
          <Link href="/shop?tab=stores" className={`bg-tint-sage hidden lg:flex ${tile}`}>
            <TileGo />
            <TileArt>
              <StoresArt />
            </TileArt>
            <span className={tileEyebrow}>Verified stores</span>
            <span>
              <b className={tileTitle}>{stores.length} reviewed sellers</b>
              <span className="text-sm">Every store checked</span>
            </span>
          </Link>
          <Link href="/watch" className={`bg-primary text-surface hidden lg:flex ${tile}`}>
            <TileGo />
            <TileArt>
              <VideoArt />
            </TileArt>
            <span className={tileEyebrow}>Watch &amp; shop</span>
            <span>
              <b className={tileTitle}>See it on video</b>
              <span className="text-line text-sm">Real fit, real flaws</span>
            </span>
          </Link>
        </section>

        <LiveTicker items={tickerItems} className="mt-4 sm:mt-5" />

        {/* Categories */}
        <Reveal>
          <section aria-labelledby="cat-h" className={SECTION}>
            <SectionHead
              id="cat-h"
              title="Shop every category"
              sub="Not just clothes: books, home, electronics and more."
              href="/shop"
            />
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))] sm:gap-3">
              {categoryTiles.map(({ name, count, Icon, tint }) => {
                const inStock = count > 0;
                const box =
                  'group relative isolate flex flex-col gap-2.5 overflow-hidden rounded-[18px] px-2.5 py-3 sm:gap-[18px] sm:rounded-3xl sm:p-[18px]';
                const body = (
                  <>
                    <Icon
                      aria-hidden
                      strokeWidth={1.3}
                      className="pointer-events-none absolute -right-3 -bottom-3 -z-10 h-[72px] w-[72px] -rotate-12 opacity-[0.13] transition-all duration-500 ease-out group-hover:scale-110 group-hover:rotate-0 sm:-right-4 sm:-bottom-4 sm:h-[110px] sm:w-[110px]"
                    />
                    <span
                      className={`flex h-9 w-9 items-center justify-center rounded-full transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110 sm:h-12 sm:w-12 ${
                        inStock ? 'bg-surface shadow-[0_6px_14px_-8px_rgba(51,37,34,0.5)]' : 'bg-fill'
                      }`}
                    >
                      <Icon className="h-[18px] w-[18px] sm:h-6 sm:w-6" strokeWidth={1.8} aria-hidden />
                    </span>
                    {inStock ? (
                      <span
                        aria-hidden
                        className="bg-primary text-surface absolute top-2 right-2 flex h-7 w-7 translate-x-1 -translate-y-1 items-center justify-center rounded-full opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:translate-y-0 group-hover:opacity-100 sm:top-3.5 sm:right-3.5 sm:h-8 sm:w-8"
                      >
                        <ArrowUpRight className="h-4 w-4" strokeWidth={2.2} />
                      </span>
                    ) : (
                      <span className="bg-surface text-muted absolute top-3 right-3 rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase sm:top-3.5 sm:right-3.5">
                        Soon
                      </span>
                    )}
                    <span className="min-w-0">
                      <b className="block text-xs leading-tight sm:text-[15px]">{name}</b>
                      <span className="text-[11px] sm:text-[13px]">
                        {inStock ? (
                          <>
                            <b className="font-extrabold">{count}</b> {count === 1 ? 'piece' : 'pieces'}
                          </>
                        ) : (
                          'Coming soon'
                        )}
                      </span>
                    </span>
                  </>
                );
                return inStock ? (
                  <Link
                    key={name}
                    href={`/shop?category=${encodeURIComponent(name)}`}
                    className={`${tint} ${box} transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_16px_30px_-16px_rgba(51,37,34,0.45)] active:scale-[0.97]`}
                  >
                    {body}
                  </Link>
                ) : (
                  // Phones list only what's in stock; the grid is too tight there.
                  <div key={name} className={`border-line text-muted hidden border border-dashed sm:flex ${box}`}>
                    {body}
                  </div>
                );
              })}
            </div>
          </section>
        </Reveal>

        {/* Budget */}
        <Reveal>
          <section aria-labelledby="budget-h" className={SECTION}>
            <h2 id="budget-h" className={`${H2} mb-4 sm:mb-[18px]`}>
              Shop by budget
            </h2>
            <div className="hide-scrollbar -mx-3 flex gap-2.5 overflow-x-auto px-3 sm:mx-0 sm:grid sm:grid-cols-[repeat(auto-fit,minmax(200px,1fr))] sm:gap-3.5 sm:px-0">
              {BUDGETS.map((budget, i) => {
                const dark = i === BUDGETS.length - 1;
                return (
                  <Link
                    key={budget.href}
                    href={budget.href}
                    className={`${BUDGET_TINTS[i]} group relative isolate flex min-h-[112px] w-[168px] shrink-0 flex-col justify-between overflow-hidden rounded-[22px] p-4 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_16px_30px_-16px_rgba(51,37,34,0.5)] active:scale-[0.98] sm:min-h-[150px] sm:w-auto sm:rounded-[28px] sm:p-6`}
                  >
                    <span
                      aria-hidden
                      className={`absolute -right-6 -bottom-6 -z-10 h-24 w-24 rounded-full transition-transform duration-500 group-hover:scale-125 sm:h-32 sm:w-32 ${dark ? 'bg-surface/10' : 'bg-surface/45'}`}
                    />
                    <span
                      aria-hidden
                      className={`absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:rotate-12 sm:top-5 sm:right-5 sm:h-10 sm:w-10 ${dark ? 'bg-surface text-primary' : 'bg-primary text-surface'}`}
                    >
                      <ArrowUpRight className="h-4 w-4 sm:h-[18px] sm:w-[18px]" strokeWidth={2.2} />
                    </span>
                    <span>
                      <span className={`block text-[11px] font-semibold sm:text-[13px] ${dark ? 'text-line' : 'text-primary/70'}`}>
                        {budget.pre}
                      </span>
                      <b className="text-xl tracking-[-0.04em] sm:text-[30px]">{budget.label}</b>
                    </span>
                    <span className="self-end transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-105">
                      <CoinStack count={i + 1} />
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
        </Reveal>

        {/* Product rails */}
        {rails.map((rail) => (
          <Reveal key={rail.id}>
            <section
              aria-labelledby={rail.id}
              className={SECTION}
            >
              <SectionHead
                id={rail.id}
                title={rail.title}
                sub={rail.sub}
                href={rail.href}
              />
              <div className="hide-scrollbar -mx-3 flex snap-x gap-2.5 overflow-x-auto px-3 pb-1.5 sm:mx-0 sm:gap-4 sm:px-0">
                {rail.items.map((product) => (
                  <RailCard
                    key={product.id}
                    product={product}
                    city={cityOf(product)}
                  />
                ))}
              </div>
            </section>
          </Reveal>
        ))}

        {/* Cities */}
        {cities.length > 0 && (
          <Reveal>
            <section
              aria-labelledby="city-h"
              className={`${SECTION} bg-tint-sky flex flex-wrap items-start gap-4 rounded-3xl p-[18px] sm:gap-7 sm:rounded-[32px] sm:p-9`}
            >
              <div className="min-w-0 flex-[1_1_260px]">
                <h2 id="city-h" className={H2}>
                  Thrift by city
                </h2>
                <p className="mt-2 hidden text-[15px] leading-[1.55] sm:block">
                  Browse what sellers near you are listing. Every store ships
                  nationwide with NCM.
                </p>
              </div>
              <div className="flex min-w-0 flex-[2_1_520px] flex-wrap gap-1.5 sm:gap-2">
                {cities.map((city) => (
                  <Link
                    key={city.slug}
                    href={`/thrift-store/${city.slug}`}
                    className="bg-surface hover:bg-surface/80 inline-flex h-[38px] items-center gap-2 rounded-full pr-3 pl-3 text-[13px] font-semibold sm:h-[46px] sm:pr-4 sm:text-sm"
                  >
                    <MapPin
                      className="hidden h-[15px] w-[15px] sm:block"
                      strokeWidth={2}
                      aria-hidden
                    />
                    {city.name}{' '}
                    <span className="text-muted font-medium">{city.count}</span>
                  </Link>
                ))}
              </div>
            </section>
          </Reveal>
        )}

        <HomeReels className={SECTION} />

        {/* Stores */}
        {featuredStores.length > 0 && (
          <Reveal>
            <section aria-labelledby="stores-h" className={SECTION}>
              <SectionHead
                id="stores-h"
                title="Featured stores"
                sub="Independent sellers, each reviewed before going live."
                href="/shop?tab=stores"
                cta="All stores"
              />
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-4">
                {featuredStores.map((store) => {
                  const slug = storeCity[store.id];
                  return (
                    <StoreCard
                      key={store.id}
                      profile={store}
                      covers={storeListings.get(store.id)?.covers}
                      itemCount={storeListings.get(store.id)?.count ?? 0}
                      location={slug ? cityName.get(slug) : null}
                    />
                  );
                })}
              </div>
            </section>
          </Reveal>
        )}

        {/* Trust */}
        <Reveal>
          <section aria-labelledby="trust-h" className={SECTION}>
            <h2 id="trust-h" className={`${H2} mb-4 sm:mb-[18px]`}>
              Why Nepal thrifts with us
            </h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fit,minmax(220px,1fr))] sm:gap-3">
              {TRUST.map((item) => (
                <div
                  key={item.title}
                  className={`${item.tint} flex flex-col gap-3.5 rounded-[18px] p-3.5 sm:rounded-3xl sm:p-[22px]`}
                >
                  <span className="bg-surface hidden h-12 w-12 items-center justify-center rounded-full sm:flex">
                    <svg
                      width="22"
                      height="22"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden
                    >
                      <path d={item.d} />
                    </svg>
                  </span>
                  <span>
                    <b className="block text-sm sm:text-[17px]">{item.title}</b>
                    <span className="text-xs leading-[1.4] sm:text-sm sm:leading-normal">
                      {item.text}
                    </span>
                  </span>
                </div>
              ))}
            </div>
            <Link
              href="/return-refund-policy"
              className="mt-3 inline-block text-[13px] font-bold underline"
            >
              How the guarantee works
            </Link>
          </section>
        </Reveal>

        {/* Guides */}
        {guides.length > 0 && (
          <Reveal>
            <section aria-labelledby="guides-h" className={SECTION}>
              <SectionHead
                id="guides-h"
                title="Learn to thrift"
                sub="Guides from the Thriftverse journal."
                href="/blogs"
                cta="Journal"
              />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(240px,1fr))] sm:gap-4">
                {guides.map((guide, i) => (
                  <Link
                    key={guide.slug}
                    href={`/blogs/${guide.slug}`}
                    className="group flex flex-col gap-2.5"
                  >
                    <span
                      className={`${TINTS[(i * 3 + 2) % TINTS.length]} flex aspect-[16/10] items-center justify-center rounded-[18px] sm:rounded-[22px]`}
                    >
                      <span className="bg-surface flex h-12 w-12 items-center justify-center rounded-full transition-transform group-hover:scale-105">
                        <BookOpen
                          className="h-5 w-5"
                          strokeWidth={1.9}
                          aria-hidden
                        />
                      </span>
                    </span>
                    <span className="px-1">
                      <span className="text-muted text-xs font-bold">
                        {guide.category} · {guide.readTime.replace(' read', '')}
                      </span>
                      <b className="mt-1 block text-sm leading-[1.35] sm:text-base">
                        {guide.title}
                      </b>
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          </Reveal>
        )}

        {/* FAQ */}
        <section
          aria-labelledby="faq-h"
          className={`${SECTION} flex flex-wrap gap-5 sm:gap-7`}
        >
          <div className="flex-[1_1_260px]">
            <h2 id="faq-h" className={H2}>
              Questions, answered
            </h2>
            <p className="text-muted mt-2 text-[15px]">
              {SHOW_THRIFT_BUDDY ? (
                <>
                  Or{' '}
                  <Link
                    href={BUDDY_HREF}
                    className="text-primary font-semibold underline"
                  >
                    ask Thrift Buddy
                  </Link>{' '}
                  anything.
                </>
              ) : (
                <>
                  More in the{' '}
                  <Link
                    href="/faqs"
                    className="text-primary font-semibold underline"
                  >
                    full FAQ
                  </Link>
                  .
                </>
              )}
            </p>
          </div>
          <div className="min-w-0 flex-[2_1_520px] [&>div]:max-w-none">
            <FaqAccordion faqs={HOME_FAQS} />
          </div>
        </section>

        {/* Sell */}
        <section
          id="sell"
          className="bg-primary text-surface mt-10 mb-10 flex flex-wrap items-center justify-between gap-6 rounded-[28px] px-6 py-9 sm:mt-16 sm:mb-12 sm:rounded-[32px] sm:px-10 sm:py-11"
        >
          <div className="min-w-0 flex-[1_1_420px]">
            <h2 className="mb-2.5 text-[26px] leading-[1.1] font-extrabold tracking-[-0.03em] sm:text-[34px]">
              Got things you don’t use? Open a store.
            </h2>
            <p className="text-line max-w-[520px] text-[15px] leading-relaxed">
              Free in the Thriftverse app. Your own link at
              yourname.thriftverse.shop, video listings, and a small commission
              only when something sells.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <a
              href={APP_STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-secondary text-primary inline-flex h-[52px] items-center rounded-full px-[22px] font-bold"
            >
              App Store
            </a>
            <a
              href={PLAY_STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="border-muted text-surface inline-flex h-[52px] items-center rounded-full border px-[22px] font-bold"
            >
              Google Play
            </a>
          </div>
        </section>
      </main>

      <Footer />

      {SHOW_THRIFT_BUDDY && (
        <Link
          href={BUDDY_HREF}
          className="bg-primary text-surface fixed right-3.5 bottom-[calc(86px+env(safe-area-inset-bottom))] z-40 inline-flex h-[52px] items-center gap-2 rounded-full pr-[18px] pl-3.5 text-sm font-bold shadow-[0_10px_30px_-10px_rgba(51,37,34,0.6)] lg:right-5 lg:bottom-5 lg:h-14 lg:gap-2.5 lg:pr-[22px] lg:pl-4 lg:text-[15px]"
        >
          <Sparkle className="h-[18px] w-[18px] lg:h-5 lg:w-5" />
          Ask Thrift Buddy
        </Link>
      )}

      <AppNav
        active="home"
        className="fixed inset-x-0 bottom-0 z-40 lg:hidden"
      />
    </div>
  );
}
