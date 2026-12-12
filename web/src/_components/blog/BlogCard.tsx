import { blogDateLabel, readTimeLabel, type BlogSummary } from '@/lib/blogs';
import { ChevronRight, Clock } from 'lucide-react';
import Link from 'next/link';
import BlogCover from './BlogCover';

/** One post in the /blogs grid: cover, category, title, excerpt, date and read time. */
export default function BlogCard({ blog, priority = false }: { blog: BlogSummary; priority?: boolean }) {
  return (
    <Link
      href={`/blogs/${blog.slug}`}
      className="group border-border/50 bg-surface hover:border-secondary/40 flex flex-col overflow-hidden rounded-2xl border transition-all hover:shadow-xl"
    >
      <BlogCover
        slug={blog.slug}
        title={blog.title}
        imageUrl={blog.coverImageUrl}
        imageAlt={blog.coverImageAlt}
        emoji={blog.coverEmoji}
        priority={priority}
        className="aspect-[16/10] w-full"
      />

      <div className="flex flex-1 flex-col p-6 sm:p-7">
        <span className="bg-secondary/10 text-secondary mb-3 inline-block w-fit rounded-full px-3 py-1 text-xs font-semibold">
          {blog.category}
        </span>

        <h2 className="font-heading text-primary group-hover:text-secondary mb-3 text-xl leading-snug font-bold transition-colors">
          {blog.title}
        </h2>

        <p className="text-primary/70 line-clamp-3 flex-1 text-sm leading-relaxed">{blog.excerpt}</p>

        <div className="mt-6 flex items-center justify-between gap-3">
          <div className="text-primary/50 flex items-center gap-1 text-xs">
            <Clock className="h-3.5 w-3.5" />
            <span>
              {readTimeLabel(blog.readMinutes)} · {blogDateLabel(blog.publishedAt)}
            </span>
          </div>
          <span className="text-secondary flex shrink-0 items-center gap-1 text-sm font-medium transition-all group-hover:gap-2">
            Read more <ChevronRight className="h-4 w-4" />
          </span>
        </div>
      </div>
    </Link>
  );
}
