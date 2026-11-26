import { getSeoCatalogue } from '@/actions/catalogue';
import { CATEGORY_ICONS } from '@/lib/category-icons';
import ExploreNavbar from '@/_components/explore/ExploreNavbar';
import Footer from '@/_components/landing/Footer';
import LookingForCard from '@/_components/looking-for/LookingForCard';
import ProductCard from '@/_components/ProductCard';
import { SEO_CATEGORIES } from '@/lib/seo/categories-seo';
import { Search, Tag } from 'lucide-react';
import Link from 'next/link';

/**
 * The canvas's "Page not found" screen: a way back into the shop and a few
 * fresh pieces. Used by the site-wide 404 and by a product link that no longer
 * resolves, which is usually a piece that sold.
 */
export default async function NotFoundView() {
  const { products } = await getSeoCatalogue().catch(() => ({ products: [] }));
  const fresh = products.slice(0, 6);

  return (
    <div className="bg-background text-primary flex min-h-screen flex-col">
      <ExploreNavbar seamless />

      <main className="mx-auto flex w-full max-w-[760px] flex-col items-center gap-4 px-6 pt-8 pb-8 text-center">
        <div
          aria-hidden
          className="flex items-center gap-2.5 text-[88px] leading-none font-extrabold tracking-[-0.06em] sm:text-[120px]"
        >
          <span>4</span>
          <span className="bg-tint-peach relative flex h-[92px] w-[80px] items-center justify-center rounded-[22px] sm:h-[120px] sm:w-[104px] sm:rounded-[28px]">
            <Tag className="h-12 w-12 sm:h-16 sm:w-16" strokeWidth={1.4} />
            <span className="bg-primary text-surface absolute -top-2.5 -right-2.5 rounded-full px-2.5 py-1 text-[13px] font-extrabold tracking-normal">
              Sold
            </span>
          </span>
          <span>4</span>
        </div>
        <h1 className="mt-2 text-[28px] leading-[1.1] font-extrabold tracking-[-0.035em] sm:text-4xl">
          This page has already been thrifted
        </h1>
        <p className="text-muted max-w-[480px] text-base leading-[1.6]">
          The page you’re looking for doesn’t exist or has moved. If you followed a link to an
          item, it may have sold.
        </p>

        <form role="search" action="/shop" method="get" className="mt-2 w-full max-w-[520px]">
          <label className="bg-fill text-muted flex h-[52px] items-center gap-3 rounded-full px-5">
            <Search className="h-[18px] w-[18px] shrink-0" strokeWidth={2.2} aria-hidden />
            <span className="sr-only">Search Thriftverse</span>
            <input
              type="search"
              name="q"
              placeholder="Search for something similar"
              className="text-primary min-w-0 flex-1 bg-transparent text-base outline-none"
            />
          </label>
        </form>

        <LookingForCard
          className="w-full max-w-[520px]"
          title="Wanted this item?"
          body="If a piece you liked is gone, tell sellers what you're after and they'll come to you."
        />

        <div className="flex flex-wrap justify-center gap-2.5">
          <Link href="/" className="bg-primary text-surface inline-flex h-[50px] items-center rounded-full px-6 font-bold">
            Go to homepage
          </Link>
          <Link href="/track-order" className="bg-fill inline-flex h-[50px] items-center rounded-full px-6 font-bold">
            Track an order
          </Link>
          <Link href="/help" className="bg-fill inline-flex h-[50px] items-center rounded-full px-6 font-bold">
            Get help
          </Link>
        </div>

        <nav aria-label="Browse categories" className="mt-4 flex flex-wrap justify-center gap-2">
          {SEO_CATEGORIES.slice(0, 6).map((category) => {
            const Icon = CATEGORY_ICONS[category.dbNames[0]] ?? Tag;
            return (
              <Link
                key={category.slug}
                href={`/thrift/${category.slug}`}
                className="flex w-[84px] flex-col items-center gap-2 text-xs font-semibold"
              >
                <span className="bg-fill flex h-14 w-14 items-center justify-center rounded-full">
                  <Icon className="h-6 w-6" strokeWidth={1.8} aria-hidden />
                </span>
                {category.label}
              </Link>
            );
          })}
        </nav>
      </main>

      {fresh.length > 0 && (
        <section className="px-5 pt-4 pb-14">
          <h2 className="mb-[18px] text-center text-[22px] font-extrabold tracking-[-0.02em]">
            Fresh drops instead
          </h2>
          <div className="mx-auto grid max-w-[1240px] grid-cols-2 gap-x-3.5 gap-y-5 sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))]">
            {fresh.map((product) => (
              <ProductCard key={product.id} product={product} currency={product.store?.currency || 'NPR'} />
            ))}
          </div>
        </section>
      )}

      <Footer />
    </div>
  );
}
