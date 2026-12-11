import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import {
  ChevronLeft,
  Clock,
  Calendar,
  User,
  Lightbulb,
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  ArrowLeftRight,
} from 'lucide-react';
import Image from 'next/image';
import Header from '@/_components/common/Header';
import Footer from '@/_components/landing/Footer';
import JsonLd from '@/_components/seo/JsonLd';
import BlogCover from '@/_components/blog/BlogCover';
import BlogCard from '@/_components/blog/BlogCard';
import {
  blogDateLabel,
  blogImageUrls,
  readTimeLabel,
  type Blog,
  type BlogSummary,
} from '@/lib/blogs';
import { getAllBlogs, getBlogBySlug } from '@/lib/blogs-data';
import {
  buildBlogPostingSchema,
  buildBreadcrumbSchema,
  buildFaqSchema,
} from '@/lib/seo/schemas';
import {
  absoluteUrl,
  SITE_LOCALE,
  SITE_NAME,
  SITE_OG_IMAGE,
  SITE_URL,
} from '@/lib/seo/site';

const RELATED_COUNT = 3;

/**
 * Up to three other guides, same category first, newest first within each.
 * This is the journal's main internal-link path between articles, so a
 * failure to read the list only hides the block — it never breaks the post.
 */
async function relatedPosts(blog: Blog): Promise<BlogSummary[]> {
  try {
    const others = (await getAllBlogs()).filter((post) => post.slug !== blog.slug);
    const sameCategory = others.filter((post) => post.category === blog.category);
    const rest = others.filter((post) => post.category !== blog.category);
    return [...sameCategory, ...rest].slice(0, RELATED_COUNT);
  } catch {
    return [];
  }
}

interface Props {
  params: Promise<{ slug: string }>;
}

// Posts come from the database: rebuild a page at most hourly (the data cache
// is hourly too), and render posts published after the build on first visit.
export const revalidate = 3600;

/**
 * Pre-renders the published posts at build time. If the database can't be
 * read then, the build still succeeds and each post renders on first visit.
 */
export async function generateStaticParams() {
  try {
    return (await getAllBlogs()).map((blog) => ({ slug: blog.slug }));
  } catch {
    return [];
  }
}

/** The post, or null when it doesn't exist or can't be read (the page itself shows the error). */
async function loadForMetadata(slug: string): Promise<Blog | null> {
  try {
    return await getBlogBySlug(slug);
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const blog = await loadForMetadata(slug);
  if (!blog) return {};

  const url = `${SITE_URL}/blogs/${blog.slug}`;

  const metaTitle = blog.metaTitle ?? blog.title;
  // The cover is the share image; the site image until one is uploaded.
  const image = blog.coverImageUrl
    ? { url: blog.coverImageUrl, alt: blog.coverImageAlt || blog.title }
    : { url: SITE_OG_IMAGE, width: 1200, height: 630, alt: blog.title };

  return {
    title: metaTitle,
    description: blog.excerpt,
    alternates: { canonical: url },
    openGraph: {
      title: blog.title,
      description: blog.excerpt,
      url,
      siteName: SITE_NAME,
      type: 'article',
      locale: SITE_LOCALE,
      publishedTime: blog.publishedAt,
      authors: [blog.author],
      images: [image],
    },
    twitter: {
      card: 'summary_large_image',
      title: blog.title,
      description: blog.excerpt,
      images: [image.url],
    },
  };
}

/**
 * One guide. A slug with no published post is a 404; a database failure
 * throws to ../error.tsx ("Try again") rather than a 404, so a hiccup never
 * tells search engines the article is gone. ./loading.tsx shows meanwhile.
 */
export default async function BlogDetailPage({ params }: Props) {
  const { slug } = await params;
  const blog = await getBlogBySlug(slug);

  if (!blog) notFound();

  const related = await relatedPosts(blog);
  const url = `${SITE_URL}/blogs/${blog.slug}`;
  // Fall back to omitting the date rather than emitting an Invalid Date into
  // structured data.
  const published = new Date(blog.publishedAt);
  const datePublished = Number.isNaN(published.getTime())
    ? undefined
    : published.toISOString();
  // Same treatment for the last substantive edit. Falling back to
  // datePublished below means an unedited post is still honestly described.
  const updated = blog.updatedAt ? new Date(blog.updatedAt) : null;
  const dateModified =
    updated && !Number.isNaN(updated.getTime())
      ? updated.toISOString()
      : undefined;

  return (
    <div className="min-h-screen bg-background">
      <JsonLd
        data={[
          ...(datePublished
            ? [
                buildBlogPostingSchema({
                  title: blog.title,
                  description: blog.excerpt,
                  url,
                  datePublished,
                  dateModified: dateModified || datePublished,
                  author: blog.author,
                  images: blogImageUrls(blog).map((src) => absoluteUrl(src)),
                }),
              ]
            : []),
          buildBreadcrumbSchema([
            { name: 'Thrift Nepal', path: '/' },
            { name: 'Guides', path: '/blogs' },
            { name: blog.title, path: `/blogs/${blog.slug}` },
          ]),
          ...(blog.faqs?.length ? [buildFaqSchema(blog.faqs)] : []),
        ]}
      />
      <Header />

      {/* Hero */}
      <div className="relative overflow-hidden bg-gradient-to-br from-background via-surface to-secondary/10 border-b border-border/50 pt-16 md:pt-20 lg:pt-[113px]">
        <div className="absolute inset-0 opacity-20">
          <div className="absolute top-10 right-10 w-72 h-72 bg-secondary/30 rounded-full blur-3xl" />
          <div className="absolute bottom-0 left-10 w-64 h-64 bg-accent-1/20 rounded-full blur-3xl" />
        </div>

        <div className="relative mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8 lg:py-14">
          {/* Breadcrumb */}
          <div className="mb-8 flex items-center gap-2 text-sm text-primary/50">
            <Link href="/blogs" className="hover:text-secondary transition-colors">
              Blog
            </Link>
            <span>/</span>
            <span className="text-primary/80 truncate">{blog.title}</span>
          </div>

          {/* Category */}
          <span className="mb-4 inline-block rounded-full bg-secondary/10 px-3 py-1 text-xs font-semibold text-secondary">
            {blog.category}
          </span>

          {/* Title, with the emoji beside it until the post has a cover image */}
          <div className="flex items-start gap-5">
            {!blog.coverImageUrl && blog.coverEmoji ? (
              <div className="flex-shrink-0 hidden sm:flex h-20 w-20 items-center justify-center rounded-2xl bg-secondary/10 text-4xl">
                {blog.coverEmoji}
              </div>
            ) : null}
            <h1 className="font-heading text-3xl font-bold text-primary sm:text-4xl lg:text-5xl leading-tight">
              {blog.title}
            </h1>
          </div>

          {/* Meta */}
          <div className="mt-6 flex flex-wrap items-center gap-4 text-sm text-primary/60">
            <span className="flex items-center gap-1.5">
              <User className="h-4 w-4" />
              {blog.author}
            </span>
            <span className="flex items-center gap-1.5">
              <Calendar className="h-4 w-4" />
              <time dateTime={blog.publishedAt}>{blogDateLabel(blog.publishedAt)}</time>
            </span>
            <span className="flex items-center gap-1.5">
              <Clock className="h-4 w-4" />
              {readTimeLabel(blog.readMinutes)}
            </span>
          </div>
        </div>
      </div>

      {/* Cover image */}
      {blog.coverImageUrl ? (
        <div className="mx-auto max-w-4xl px-4 pt-8 sm:px-6 sm:pt-12 lg:px-8">
          <BlogCover
            slug={blog.slug}
            title={blog.title}
            imageUrl={blog.coverImageUrl}
            imageAlt={blog.coverImageAlt}
            emoji={blog.coverEmoji}
            priority
            className="aspect-[16/9] w-full rounded-3xl"
          />
        </div>
      ) : null}

      {/* Content */}
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 sm:py-16">
        {/* Intro */}
        <p className="text-lg text-primary/80 leading-relaxed mb-12 border-l-4 border-secondary/50 pl-6">
          {blog.intro}
        </p>

        {/* Steps */}
        <div className="space-y-8">
          {blog.steps.map((step, index) => (
            <div
              key={index}
              className="rounded-2xl border border-border/50 bg-surface p-6 sm:p-8 transition-all hover:shadow-md"
            >
              {/* Step header */}
              <div className="flex items-start gap-4 mb-4">
                <div className="flex-shrink-0 h-10 w-10 rounded-full bg-secondary/10 flex items-center justify-center">
                  <span className="text-sm font-bold text-secondary">{index + 1}</span>
                </div>
                <h2 className="font-heading text-xl font-bold text-primary pt-1.5">
                  {step.title}
                </h2>
              </div>

              {/* Description - handle newlines */}
              <div className="pl-14 space-y-2">
                {step.description.split('\n\n').map((para, i) => {
                  if (para.startsWith('•')) {
                    // bullet list block
                    return (
                      <ul key={i} className="space-y-1.5 mt-2">
                        {para.split('\n').map((line, j) => (
                          <li key={j} className="flex items-start gap-2 text-primary/80">
                            <CheckCircle2 className="h-4 w-4 text-secondary mt-0.5 flex-shrink-0" />
                            <span>{line.replace(/^•\s*/, '')}</span>
                          </li>
                        ))}
                      </ul>
                    );
                  }
                  return (
                    <p key={i} className="text-primary/75 leading-relaxed">
                      {para}
                    </p>
                  );
                })}

                {/* Section photo. Plain <img>: images are unoptimized
                    site-wide (next.config.ts). Only present once uploaded. */}
                {step.image && (
                  <figure className="mt-5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={step.image.src}
                      alt={step.image.alt}
                      loading="lazy"
                      decoding="async"
                      className="w-full rounded-xl border border-border/50 object-cover max-h-112"
                    />
                    {step.image.caption && (
                      <figcaption className="mt-2 text-sm text-primary/55">
                        {step.image.caption}
                      </figcaption>
                    )}
                  </figure>
                )}

                {/* Price/comparison table. A real <table> rather than a
                    styled grid: table snippets and AI extraction both key off
                    the actual element, not its appearance. */}
                {step.table && (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full border-collapse text-sm">
                      <caption className="sr-only">{step.table.caption}</caption>
                      <thead>
                        <tr className="bg-secondary/10">
                          {step.table.columns.map((col) => (
                            <th
                              key={col}
                              scope="col"
                              className="border border-border/60 px-3 py-2 text-left font-semibold text-primary"
                            >
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {step.table.rows.map((row) => (
                          <tr key={row[0]} className="even:bg-background/60">
                            {row.map((cell, ci) => (
                              <td
                                key={ci}
                                className="border border-border/60 px-3 py-2 text-primary/80"
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Highlight callout */}
                {step.highlight && (
                  <div className="mt-4 flex items-start gap-3 rounded-xl bg-secondary/10 border border-secondary/20 px-4 py-3">
                    <AlertCircle className="h-5 w-5 text-secondary flex-shrink-0 mt-0.5" />
                    <p className="text-sm font-medium text-primary/80">{step.highlight}</p>
                  </div>
                )}

                {/* Tip callout */}
                {step.tip && (
                  <div className="mt-4 flex items-start gap-3 rounded-xl bg-accent-1/10 border border-accent-1/20 px-4 py-3">
                    <Lightbulb className="h-5 w-5 text-accent-1 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-primary/70">
                      <span className="font-semibold text-accent-1">Tip: </span>
                      {step.tip}
                    </p>
                  </div>
                )}

                {/* Alternative approach */}
                {step.alternative && (
                  <div className="mt-4 flex items-start gap-3 rounded-xl bg-surface border border-border/60 px-4 py-3">
                    <ArrowLeftRight className="h-5 w-5 text-primary/40 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-primary/70">
                      <span className="font-semibold text-primary/80">Or: </span>
                      {step.alternative}
                    </p>
                  </div>
                )}

                {/* In-article link into a landing page */}
                {step.link && (
                  <div className="mt-4">
                    <Link
                      href={step.link.href}
                      className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 font-sans text-sm font-semibold tracking-wide text-surface shadow-sm transition-colors duration-200 hover:bg-primary/90"
                    >
                      {step.link.label}
                      <ArrowLeftRight className="h-3.5 w-3.5 rotate-180" />
                    </Link>
                  </div>
                )}

                {/* Shipping label preview + download */}
                {step.labelUrl && (
                  <div className="mt-4 rounded-xl border border-border/50 bg-background overflow-hidden">
                    <div className="px-4 py-3 border-b border-border/50 flex items-center justify-between gap-4">
                      <span className="text-sm font-medium text-primary">Shipping Label Preview</span>
                      <div className="flex items-center gap-2">
                        <a
                          href={step.labelUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 bg-surface px-3 py-1.5 text-xs font-medium text-primary/70 hover:text-primary hover:border-secondary/50 transition-all"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          View
                        </a>
                        <a
                          href={step.labelUrl}
                          download
                          className="inline-flex items-center gap-1.5 rounded-lg bg-secondary/10 border border-secondary/20 px-3 py-1.5 text-xs font-medium text-secondary hover:bg-secondary/20 transition-all"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download
                        </a>
                      </div>
                    </div>
                    <div className="p-3">
                      <Image
                        src={step.labelUrl}
                        alt="Thriftverse Shipping Label"
                        width={800}
                        height={400}
                        className="w-full rounded-lg object-contain max-h-64"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Conclusion */}
        <div className="mt-12 rounded-2xl bg-gradient-to-br from-secondary/10 to-accent-2/10 border border-secondary/20 p-8">
          <h2 className="font-heading text-xl font-bold text-primary mb-3">
            The short version
          </h2>
          <p className="text-primary/75 leading-relaxed">{blog.conclusion}</p>
        </div>

        {/* FAQs. Rendered visibly because FAQPage schema must reflect content
            the reader can actually see - markup without a visible counterpart
            is a structured-data violation, not a shortcut. */}
        {blog.faqs && blog.faqs.length > 0 && (
          <section className="mt-12">
            <h2 className="font-heading text-2xl font-bold text-primary mb-6">
              {blog.title.replace(/:.*$/, '')}: common questions
            </h2>
            <div className="space-y-4">
              {blog.faqs.map((faq) => (
                <div
                  key={faq.question}
                  className="rounded-xl border border-border/50 bg-surface p-5"
                >
                  <h3 className="font-heading text-base font-bold text-primary mb-2">
                    {faq.question}
                  </h3>
                  <p className="text-primary/75 leading-relaxed text-sm">
                    {faq.answer}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Related guides */}
        {related.length > 0 && (
          <section className="mt-12">
            <h2 className="font-heading text-2xl font-bold text-primary mb-6">
              Keep reading
            </h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((post) => (
                <BlogCard key={post.slug} blog={post} />
              ))}
            </div>
          </section>
        )}

        {/* Back to blogs */}
        <div className="mt-12 pt-8 border-t border-border/50">
          <Link
            href="/blogs"
            className="inline-flex items-center gap-2 text-sm font-medium text-secondary hover:gap-3 transition-all"
          >
            <ChevronLeft className="h-4 w-4" />
            Back to all posts
          </Link>
        </div>
      </div>

      <Footer />
    </div>
  );
}
