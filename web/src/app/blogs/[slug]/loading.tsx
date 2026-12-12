import Header from '@/_components/common/Header';

/** A guide while it loads: header band with title and meta placeholders, then step cards. */
export default function BlogPostLoading() {
  return (
    <div className="bg-background min-h-screen" aria-busy="true" aria-label="Loading guide">
      <Header />
      <div className="from-background via-surface to-secondary/10 border-border/50 border-b bg-gradient-to-br pt-16 md:pt-20 lg:pt-[113px]">
        <div className="mx-auto max-w-4xl space-y-4 px-4 py-6 sm:px-6 sm:py-10 lg:px-8 lg:py-14">
          <div className="bg-fill h-4 w-40 animate-pulse rounded-full" />
          <div className="bg-fill h-6 w-24 animate-pulse rounded-full" />
          <div className="bg-fill h-10 w-11/12 animate-pulse rounded-xl" />
          <div className="bg-fill h-10 w-2/3 animate-pulse rounded-xl" />
          <div className="bg-fill h-4 w-72 animate-pulse rounded-full" />
        </div>
      </div>
      <div className="mx-auto max-w-4xl space-y-8 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="bg-fill aspect-[16/9] w-full animate-pulse rounded-3xl" />
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="border-border/50 bg-surface space-y-3 rounded-2xl border p-6 sm:p-8">
            <div className="bg-fill h-6 w-1/2 animate-pulse rounded-lg" />
            <div className="bg-fill h-4 w-full animate-pulse rounded-full" />
            <div className="bg-fill h-4 w-5/6 animate-pulse rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
