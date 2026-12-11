/**
 * The Thriftverse journal: types and plain helpers shared by the blog pages,
 * the home page's "Learn to thrift" and the sitemap. Posts live in the
 * `blogs` table (app migration 078, seeded by 079); lib/blogs-data.ts reads
 * them. No database or React here.
 */

export interface BlogStep {
  title: string;
  /** Paragraphs split by a blank line; a paragraph starting with • is a bullet list, one item per line. */
  description: string;
  tip?: string;
  highlight?: string;
  /** Renders the shipping-label preview + download widget. Image URLs only. */
  labelUrl?: string;
  alternative?: string;
  /**
   * In-article link to a landing page. This is what carries readers (and
   * internal PageRank) from a guide into the matching city or category page,
   * so buyer guides should almost always have one.
   */
  link?: { href: string; label: string };
  /**
   * Renders a real <table>. Google lifts tables into a table snippet, and AI
   * engines quote them because the structure survives extraction.
   */
  table?: {
    caption: string;
    columns: string[];
    rows: string[][];
  };
  /**
   * A photo for this section. `src` may be empty: a post can ship with the
   * alt text written (it doubles as the shot brief in admin) before the photo
   * is taken, and the page renders nothing until there is a src.
   */
  image?: BlogImage;
}

export interface BlogImage {
  /** Public https URL or a site path; '' until uploaded. */
  src: string;
  alt: string;
  caption?: string;
}

export interface BlogFaq {
  question: string;
  answer: string;
}

/** What a card needs: the list, the home page, related links. */
export interface BlogSummary {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  author: string;
  readMinutes: number;
  /** ISO timestamp. */
  publishedAt: string;
  /** Last substantive edit (ISO), or null when never edited. */
  updatedAt: string | null;
  /** Public https URL, or null until a cover is uploaded. */
  coverImageUrl: string | null;
  coverImageAlt: string | null;
  /** Stands in for the cover until there is one. */
  coverEmoji: string | null;
}

export interface Blog extends BlogSummary {
  /** Shorter title for search results when the headline runs long. */
  metaTitle: string | null;
  intro: string;
  steps: BlogStep[];
  conclusion: string;
  faqs: BlogFaq[];
}

export interface BlogPage {
  items: BlogSummary[];
  /** 1-based. */
  page: number;
  pageCount: number;
  total: number;
}

/** Posts per page on /blogs: three rows of the three-column grid. */
export const BLOGS_PAGE_SIZE = 9;

/** Cache tag for every blog read, so an edit can purge them all at once. */
export const BLOGS_CACHE_TAG = 'blogs';

/** "6 min read". */
export function readTimeLabel(minutes: number): string {
  return `${minutes} min read`;
}

/** "February 21, 2026", on the Nepal calendar day. */
export function blogDateLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'Asia/Kathmandu',
  });
}

/**
 * ?page= as a page number. Missing → 1; anything that isn't a whole number
 * from 1 up (e.g. "0", "2.5", "abc", "1e3") → null, so the page can send the
 * reader back to the first page instead of showing nothing.
 */
export function parseBlogPage(value: string | string[] | undefined): number | null {
  if (value === undefined) return 1;
  const raw = Array.isArray(value) ? value[0] : value;
  if (!/^[1-9]\d{0,4}$/.test(raw ?? '')) return null;
  return Number(raw);
}

/** /blogs for page 1, /blogs?page=N after it — one URL per page for search engines. */
export function blogPageHref(page: number): string {
  return page <= 1 ? '/blogs' : `/blogs?page=${page}`;
}

/**
 * The page numbers to show: always the first and last, the current one and
 * its neighbours, with null where a gap is collapsed into "…".
 */
export function paginationItems(page: number, pageCount: number): (number | null)[] {
  const keep = new Set([1, pageCount, page - 1, page, page + 1]);
  const items: (number | null)[] = [];
  for (let n = 1; n <= pageCount; n++) {
    if (keep.has(n)) items.push(n);
    else if (items[items.length - 1] !== null) items.push(null);
  }
  return items;
}

// ─────────────────────────────────────────────
// Rows → posts. The body is JSONB written by hand or by admin, so it is
// checked here: a malformed step or FAQ is dropped rather than crashing the page.
// ─────────────────────────────────────────────

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';

function toStep(value: unknown): BlogStep | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  if (!isText(raw.title) || typeof raw.description !== 'string') return null;

  const step: BlogStep = { title: raw.title, description: raw.description };
  for (const key of ['tip', 'highlight', 'alternative', 'labelUrl'] as const) {
    if (isText(raw[key])) step[key] = raw[key];
  }

  const link = raw.link as Record<string, unknown> | undefined;
  if (link && isText(link.href) && isText(link.label)) step.link = { href: link.href, label: link.label };

  const table = raw.table as Record<string, unknown> | undefined;
  if (
    table &&
    Array.isArray(table.columns) &&
    Array.isArray(table.rows) &&
    table.columns.every((c) => typeof c === 'string') &&
    table.rows.every((r) => Array.isArray(r) && r.every((c) => typeof c === 'string'))
  ) {
    step.table = {
      caption: typeof table.caption === 'string' ? table.caption : '',
      columns: table.columns as string[],
      rows: table.rows as string[][],
    };
  }

  // Only a usable photo is kept: an https URL or a site path, with alt text.
  const image = raw.image as Record<string, unknown> | undefined;
  if (
    image &&
    isText(image.src) &&
    isText(image.alt) &&
    (image.src.startsWith('https://') || image.src.startsWith('/'))
  ) {
    step.image = { src: image.src, alt: image.alt };
    if (isText(image.caption)) step.image.caption = image.caption;
  }
  return step;
}

/** Every photo in a post, cover first — for the article's structured data. */
export function blogImageUrls(blog: Blog): string[] {
  const urls = [blog.coverImageUrl, ...blog.steps.map((step) => step.image?.src)];
  return urls.filter((url): url is string => Boolean(url));
}

function toFaq(value: unknown): BlogFaq | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  return isText(raw.question) && isText(raw.answer) ? { question: raw.question, answer: raw.answer } : null;
}

/** The columns a card needs — the list query selects only these. */
export const BLOG_SUMMARY_COLUMNS =
  'slug, title, excerpt, category, author, read_minutes, published_at, content_updated_at, cover_image_url, cover_image_alt, cover_emoji';

export const BLOG_COLUMNS = `${BLOG_SUMMARY_COLUMNS}, meta_title, intro, steps, conclusion, faqs`;

export interface BlogRow {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  author: string;
  read_minutes: number;
  published_at: string;
  content_updated_at: string | null;
  cover_image_url: string | null;
  cover_image_alt: string | null;
  cover_emoji: string | null;
  meta_title?: string | null;
  intro?: string;
  steps?: unknown;
  conclusion?: string;
  faqs?: unknown;
}

export function toBlogSummary(row: BlogRow): BlogSummary {
  return {
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    category: row.category,
    author: row.author,
    readMinutes: row.read_minutes,
    publishedAt: row.published_at,
    updatedAt: row.content_updated_at,
    coverImageUrl: row.cover_image_url || null,
    coverImageAlt: row.cover_image_alt || null,
    coverEmoji: row.cover_emoji || null,
  };
}

export function toBlog(row: BlogRow): Blog {
  return {
    ...toBlogSummary(row),
    metaTitle: row.meta_title || null,
    intro: row.intro ?? '',
    steps: Array.isArray(row.steps) ? row.steps.map(toStep).filter((s): s is BlogStep => s !== null) : [],
    conclusion: row.conclusion ?? '',
    faqs: Array.isArray(row.faqs) ? row.faqs.map(toFaq).filter((f): f is BlogFaq => f !== null) : [],
  };
}
