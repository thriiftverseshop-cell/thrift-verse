import BlogCard from '@/_components/blog/BlogCard';
import BlogPagination from '@/_components/blog/BlogPagination';
import BlogsHero from '@/_components/blog/BlogsHero';
import Header from '@/_components/common/Header';
import Footer from '@/_components/landing/Footer';
import { blogPageHref, parseBlogPage } from '@/lib/blogs';
import { getBlogPage } from '@/lib/blogs-data';
import { SITE_LOCALE, SITE_NAME, SITE_OG_IMAGE, SITE_URL } from '@/lib/seo/site';
import { BookOpen } from 'lucide-react';
import { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';

interface Props {
  searchParams: Promise<{ page?: string | string[] }>;
}

const DESCRIPTION =
  'Guides to thrifting in Nepal: where to thrift, what preloved clothes cost, how to wash, measure and check branded pieces, and how to sell your own.';

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const page = parseBlogPage((await searchParams).page) ?? 1;
  // Each page is its own URL; page 1 is plain /blogs.
  const url = `${SITE_URL}${blogPageHref(page)}`;
  const title = page > 1 ? `Thrifting in Nepal: Guides & Tips – Page ${page}` : 'Thrifting in Nepal: Guides, Tips & Prices';

  return {
    title,
    description: DESCRIPTION,
    alternates: { canonical: url },
    openGraph: {
      title: `${title} | Thriftverse`,
      description:
        'Guides to thrifting in Nepal: where to thrift, what things cost, and how to sell preloved clothes online.',
      url,
      siteName: SITE_NAME,
      type: 'website',
      locale: SITE_LOCALE,
      images: [{ url: SITE_OG_IMAGE, width: 1200, height: 630, alt: 'Thriftverse' }],
    },
  };
}

/**
 * The journal: newest posts first, BLOGS_PAGE_SIZE to a page (?page=N), from
 * the blogs table. While it loads, loading.tsx shows a skeleton grid; if the
 * database can't be read, getBlogPage throws and error.tsx offers "Try again".
 * A malformed ?page goes back to the first page; one past the end is a 404.
 */
export default async function BlogsPage({ searchParams }: Props) {
  const page = parseBlogPage((await searchParams).page);
  if (page === null) redirect('/blogs');

  const { items, pageCount, total } = await getBlogPage(page);
  if (page > 1 && page > pageCount) notFound();

  return (
    <div className="bg-background min-h-screen">
      <Header />
      <BlogsHero />

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-16 lg:px-8">
        {total === 0 ? (
          <div className="flex flex-col items-center py-10 text-center">
            <div className="bg-secondary/10 mb-5 flex h-16 w-16 items-center justify-center rounded-2xl">
              <BookOpen className="text-secondary h-7 w-7" />
            </div>
            <h2 className="font-heading text-primary text-2xl font-bold">No posts yet</h2>
            <p className="text-primary/60 mt-2">New guides are on the way. Check back soon!</p>
          </div>
        ) : (
          <>
            <p className="text-primary/50 mb-6 text-sm" aria-live="polite">
              {pageCount > 1 ? `Page ${page} of ${pageCount} · ` : ''}
              {total} {total === 1 ? 'post' : 'posts'}
            </p>
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((blog, i) => (
                <BlogCard key={blog.slug} blog={blog} priority={i < 3} />
              ))}
            </div>
            <BlogPagination page={page} pageCount={pageCount} />
          </>
        )}
      </div>

      <Footer />
    </div>
  );
}
