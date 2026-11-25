import AppNav from '@/_components/common/AppNav';
import Header from '@/_components/common/Header';
import Footer from '@/_components/landing/Footer';
import FaqAccordion from '@/_components/seo/FaqAccordion';
import JsonLd from '@/_components/seo/JsonLd';
import StoreCard from '@/_components/StoreCard';
import { blogs } from '@/data/blogs';
import type { CatalogueProduct, SeoCatalogue } from '@/lib/seo/catalogue-types';
import { cityStats } from '@/lib/seo/landing';
import { NEPAL_CITIES } from '@/lib/seo/locations';
import { buildFaqSchema, buildProductItemListSchema } from '@/lib/seo/schemas';
import { SHOW_THRIFT_BUDDY } from '@/lib/thrift-buddy';
import { ChevronRight, BookOpen, MapPin } from 'lucide-react';
import Link from 'next/link';
import HomeReels from './HomeReels';
import LiveTicker from './LiveTicker';
import {
  BudgetCards,
  CategoryBento,
  categoryInfo,
  Highlights,
  savingOf,
} from './HomeShowcase';
import RailCard from './RailCard';
import Reveal from './Reveal';

const BUDDY_HREF = '/thrift-buddy';
const APP_STORE_URL = 'https://apps.apple.com/np/app/thriftverse/id6758267809';
const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.thriftverse.app';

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
    <svg viewBox="0 0 24 24" aria-hidden className={`fill-secondary shrink-0 ${className}`}>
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
        <Link prefetch={false} href={href} className={QUIET_PILL}>
          {cta}
        </Link>
      )}
    </div>
  );
}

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

  const cities = NEPAL_CITIES.map((city) => ({ ...city, count: stats[city.slug].productCount }))
    .filter((city) => city.count > 0)
    .sort((a, b) => b.count - a.count);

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
    const entry = storeListings.get(product.store_id) ?? { covers: [], count: 0 };
    entry.count += 1;
    if (product.cover_image && entry.covers.length < 3) entry.covers.push(product.cover_image);
    storeListings.set(product.store_id, entry);
  }
  const storesByStock = [...stores].sort(
    (a, b) =>
      (storeListings.get(b.id)?.covers.length ?? 0) - (storeListings.get(a.id)?.covers.length ?? 0) ||
      (storeListings.get(b.id)?.count ?? 0) - (storeListings.get(a.id)?.count ?? 0)
  );
  const featuredStores = storesByStock
    .filter((store) => (storeListings.get(store.id)?.covers.length ?? 0) > 0)
    .slice(0, 3);

  // The strip of newest listings under the highlights.
  const tickerItems = newest
    .filter((p) => p.cover_image)
    .slice(0, 12)
    .map((product) => ({ product, city: cityOf(product) }));

  const guides = blogs.filter((blog) => blog.category === 'Buyer Guide').slice(0, 4);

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
        <Highlights
          products={products}
          newest={newest}
          stores={storesByStock}
          buddyHref={SHOW_THRIFT_BUDDY ? BUDDY_HREF : null}
        />

        <LiveTicker items={tickerItems} className="mt-4 sm:mt-5" />

        {/* Categories */}
        <Reveal>
          <section aria-labelledby="cat-h" className="mt-10 sm:mt-14">
            <div className="mb-4 flex items-end justify-between gap-3 sm:mb-[18px]">
              <div className="min-w-0">
                <h2 id="cat-h" className={H2}>
                  Shop every category
                </h2>
                <p className="text-muted mt-1 text-[13px] sm:text-sm">
                  Not just clothes: books, home, electronics and more. Every piece is one of a kind.
                </p>
              </div>
              <Link prefetch={false} href="/shop" className={`${QUIET_PILL} gap-1.5`}>
                See all
                <ChevronRight className="h-4 w-4" strokeWidth={2.4} aria-hidden />
              </Link>
            </div>
            <CategoryBento info={categoryInfo(categories, products)} />
          </section>
        </Reveal>

        {/* Budget */}
        <Reveal>
          <section aria-labelledby="budget-h" className="mt-10 sm:mt-14">
            <div className="mb-4 sm:mb-[18px]">
              <h2 id="budget-h" className={H2}>
                Shop by budget
              </h2>
              <p className="text-muted mt-1 hidden text-sm sm:block">
                Set your number, we’ll show what it gets you.
              </p>
            </div>
            <BudgetCards products={products} newest={newest} />
          </section>
        </Reveal>

        {/* Product rails */}
        {rails.map((rail) => (
          <Reveal key={rail.id}>
            <section aria-labelledby={rail.id} className={SECTION}>
              <SectionHead id={rail.id} title={rail.title} sub={rail.sub} href={rail.href} />
              <div className="hide-scrollbar -mx-3 flex snap-x gap-2.5 overflow-x-auto px-3 pb-1.5 sm:mx-0 sm:gap-4 sm:px-0">
                {rail.items.map((product) => (
                  <RailCard key={product.id} product={product} city={cityOf(product)} />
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
                  Browse what sellers near you are listing. Every store ships nationwide with NCM.
                </p>
              </div>
              <div className="flex min-w-0 flex-[2_1_520px] flex-wrap gap-1.5 sm:gap-2">
                {cities.map((city) => (
                  <Link prefetch={false}
                    key={city.slug}
                    href={`/thrift-store/${city.slug}`}
                    className="bg-surface hover:bg-surface/80 inline-flex h-[38px] items-center gap-2 rounded-full pr-3 pl-3 text-[13px] font-semibold sm:h-[46px] sm:pr-4 sm:text-sm"
                  >
                    <MapPin className="hidden h-[15px] w-[15px] sm:block" strokeWidth={2} aria-hidden />
                    {city.name} <span className="text-muted font-medium">{city.count}</span>
                  </Link>
                ))}
              </div>
            </section>
          </Reveal>
        )}

        <Reveal>
          <HomeReels className={SECTION} />
        </Reveal>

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
                <div key={item.title} className={`${item.tint} flex flex-col gap-3.5 rounded-[18px] p-3.5 sm:rounded-3xl sm:p-[22px]`}>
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
                    <span className="text-xs leading-[1.4] sm:text-sm sm:leading-normal">{item.text}</span>
                  </span>
                </div>
              ))}
            </div>
            <Link prefetch={false} href="/return-refund-policy" className="mt-3 inline-block text-[13px] font-bold underline">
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
                  <Link prefetch={false} key={guide.slug} href={`/blogs/${guide.slug}`} className="group flex flex-col gap-2.5">
                    <span
                      className={`${TINTS[(i * 3 + 2) % TINTS.length]} flex aspect-[16/10] items-center justify-center rounded-[18px] sm:rounded-[22px]`}
                    >
                      <span className="bg-surface flex h-12 w-12 items-center justify-center rounded-full transition-transform group-hover:scale-105">
                        <BookOpen className="h-5 w-5" strokeWidth={1.9} aria-hidden />
                      </span>
                    </span>
                    <span className="px-1">
                      <span className="text-muted text-xs font-bold">
                        {guide.category} · {guide.readTime.replace(' read', '')}
                      </span>
                      <b className="mt-1 block text-sm leading-[1.35] sm:text-base">{guide.title}</b>
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          </Reveal>
        )}

        {/* FAQ */}
        <section aria-labelledby="faq-h" className={`${SECTION} flex flex-wrap gap-5 sm:gap-7`}>
          <div className="flex-[1_1_260px]">
            <h2 id="faq-h" className={H2}>
              Questions, answered
            </h2>
            <p className="text-muted mt-2 text-[15px]">
              {SHOW_THRIFT_BUDDY ? (
                <>
                  Or{' '}
                  <Link prefetch={false} href={BUDDY_HREF} className="text-primary font-semibold underline">
                    ask Thrift Buddy
                  </Link>{' '}
                  anything.
                </>
              ) : (
                <>
                  More in the{' '}
                  <Link prefetch={false} href="/faqs" className="text-primary font-semibold underline">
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
              Free in the Thriftverse app. Your own link at yourname.thriftverse.shop, video
              listings, and a small commission only when something sells.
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
        <Link prefetch={false}
          href={BUDDY_HREF}
          className="bg-primary text-surface fixed right-3.5 bottom-[calc(86px+env(safe-area-inset-bottom))] z-40 inline-flex h-[52px] items-center gap-2 rounded-full pr-[18px] pl-3.5 text-sm font-bold shadow-[0_10px_30px_-10px_rgba(51,37,34,0.6)] lg:right-5 lg:bottom-5 lg:h-14 lg:gap-2.5 lg:pr-[22px] lg:pl-4 lg:text-[15px]"
        >
          <Sparkle className="h-[18px] w-[18px] lg:h-5 lg:w-5" />
          Ask Thrift Buddy
        </Link>
      )}

      <AppNav active="home" className="fixed inset-x-0 bottom-0 z-40 lg:hidden" />
    </div>
  );
}
