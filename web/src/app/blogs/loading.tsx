import BlogsHero from '@/_components/blog/BlogsHero';
import Header from '@/_components/common/Header';

/** /blogs while its posts load: the real header and hero, then a grid of placeholder cards. */
export default function BlogsLoading() {
  return (
    <div className="bg-background min-h-screen">
      <Header />
      <BlogsHero />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-16 lg:px-8" aria-busy="true" aria-label="Loading posts">
        <div className="bg-fill mb-6 h-4 w-32 animate-pulse rounded-full" />
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="border-border/50 bg-surface overflow-hidden rounded-2xl border">
              <div className="bg-fill aspect-[16/10] w-full animate-pulse" />
              <div className="space-y-3 p-6 sm:p-7">
                <div className="bg-fill h-5 w-24 animate-pulse rounded-full" />
                <div className="bg-fill h-6 w-11/12 animate-pulse rounded-lg" />
                <div className="bg-fill h-6 w-2/3 animate-pulse rounded-lg" />
                <div className="bg-fill h-4 w-full animate-pulse rounded-full" />
                <div className="bg-fill h-4 w-5/6 animate-pulse rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
