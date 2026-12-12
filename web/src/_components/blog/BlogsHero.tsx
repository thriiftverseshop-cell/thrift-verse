import { BookOpen } from 'lucide-react';

/** The /blogs header band. Shared by the page, its loading skeleton and its error screen so they line up. */
export default function BlogsHero() {
  return (
    <div className="from-background via-surface to-secondary/10 relative overflow-hidden bg-linear-to-br pt-16 md:pt-20 lg:pt-[113px]">
      <div className="absolute inset-0 opacity-20">
        <div className="bg-secondary/30 absolute top-20 right-10 h-72 w-72 rounded-full blur-3xl" />
        <div className="bg-accent-1/20 absolute bottom-10 left-10 h-96 w-96 rounded-full blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-14 lg:px-8 lg:py-20">
        <div className="text-center">
          <div className="bg-secondary/10 border-secondary/20 mb-6 inline-flex items-center gap-2 rounded-full border px-4 py-2">
            <BookOpen className="text-secondary h-4 w-4" />
            <span className="text-primary text-sm font-semibold">Thriftverse Blog</span>
          </div>

          <h1 className="font-heading text-primary mb-4 text-4xl font-bold sm:text-5xl">Thrifting in Nepal: Guides</h1>
          <p className="text-primary/70 mx-auto max-w-xl text-lg">
            Where to thrift in Nepal, what preloved pieces cost, and how to run your own thrift store.
          </p>
        </div>
      </div>
    </div>
  );
}
