import { unstable_cache } from 'next/cache';
import {
  BLOG_COLUMNS,
  BLOG_SUMMARY_COLUMNS,
  BLOGS_CACHE_TAG,
  BLOGS_PAGE_SIZE,
  toBlog,
  toBlogSummary,
  type Blog,
  type BlogPage,
  type BlogRow,
  type BlogSummary,
} from '@/lib/blogs';
import { createServiceRoleClient } from '@/lib/supabase/server';

/**
 * Reads the journal from the `blogs` table (app migration 078). Server only.
 *
 * Every read is cached for an hour and tagged BLOGS_CACHE_TAG. A failed read
 * THROWS instead of returning an empty list: an error is never cached, the
 * blog pages show their error screen (with "Try again"), and a database
 * hiccup can't be mistaken for "no posts" — which would also tell search
 * engines the articles are gone. The home page and sitemap catch it and
 * simply leave the posts out.
 *
 * The service role skips RLS, so every query repeats the public rule itself:
 * published, and published_at has passed.
 */

const HOUR = 60 * 60;

export class BlogsUnavailableError extends Error {
  constructor(what: string, cause: unknown) {
    super(`Couldn't load ${what}`);
    this.name = 'BlogsUnavailableError';
    this.cause = cause;
  }
}

function published() {
  return createServiceRoleClient()
    .from('blogs')
    .select(BLOG_SUMMARY_COLUMNS, { count: 'exact' })
    .eq('status', 'published')
    .lte('published_at', new Date().toISOString());
}

async function queryPage(page: number): Promise<BlogPage> {
  const from = (page - 1) * BLOGS_PAGE_SIZE;
  const { data, error, count } = await published()
    .order('published_at', { ascending: false })
    .order('slug', { ascending: true })
    .range(from, from + BLOGS_PAGE_SIZE - 1);

  if (error) {
    // PGRST103: the page starts past the last post. Not an error — the page
    // turns it into a 404 from the total.
    if (error.code !== 'PGRST103') {
      console.error('Error loading blog page:', error);
      throw new BlogsUnavailableError('the journal', error);
    }
  }

  const total = count ?? 0;
  return {
    items: ((error ? [] : data) as BlogRow[]).map(toBlogSummary),
    page,
    pageCount: Math.max(1, Math.ceil(total / BLOGS_PAGE_SIZE)),
    total,
  };
}

async function queryBySlug(slug: string): Promise<Blog | null> {
  const { data, error } = await createServiceRoleClient()
    .from('blogs')
    .select(BLOG_COLUMNS)
    .eq('slug', slug)
    .eq('status', 'published')
    .lte('published_at', new Date().toISOString())
    .maybeSingle();

  if (error) {
    console.error('Error loading blog post:', { slug, error });
    throw new BlogsUnavailableError('this guide', error);
  }
  return data ? toBlog(data as BlogRow) : null;
}

async function queryLatest(category: string | null, limit: number): Promise<BlogSummary[]> {
  let request = published();
  if (category) request = request.eq('category', category);
  const { data, error } = await request
    .order('published_at', { ascending: false })
    .order('slug', { ascending: true })
    .limit(limit);

  if (error) {
    console.error('Error loading latest blogs:', error);
    throw new BlogsUnavailableError('the latest guides', error);
  }
  return (data as BlogRow[]).map(toBlogSummary);
}

/** Every published post, newest first — for the sitemap and static params. */
async function queryAll(): Promise<BlogSummary[]> {
  const { data, error } = await published().order('published_at', { ascending: false }).limit(1000);
  if (error) {
    console.error('Error loading all blogs:', error);
    throw new BlogsUnavailableError('the journal', error);
  }
  return (data as BlogRow[]).map(toBlogSummary);
}

const options = { revalidate: HOUR, tags: [BLOGS_CACHE_TAG] };

/** One page of /blogs (1-based). Throws BlogsUnavailableError when the database can't be read. */
export const getBlogPage = unstable_cache(queryPage, ['blogs:page'], options);

/** One published post, or null when there's no such post. Throws when the database can't be read. */
export const getBlogBySlug = unstable_cache(queryBySlug, ['blogs:slug'], options);

/** The newest posts, optionally of one category (the home page shows Buyer Guides). Throws on failure. */
export const getLatestBlogs = unstable_cache(queryLatest, ['blogs:latest'], options);

/** Every published post. Throws on failure. */
export const getAllBlogs = unstable_cache(queryAll, ['blogs:all'], options);
