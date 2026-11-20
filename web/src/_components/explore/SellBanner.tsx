import Link from 'next/link';

/** Closing call to sellers above the footer on the marketplace pages. */
export default function SellBanner() {
  return (
    <div className="mx-auto max-w-[1440px] px-3 pb-10 sm:px-5">
      <section className="bg-tint-peach text-primary flex flex-col items-center gap-3.5 rounded-[32px] px-6 py-12 text-center sm:px-8">
        <h2 className="text-[28px] leading-[1.1] font-extrabold tracking-[-0.03em] sm:text-4xl">
          Turn your wardrobe into a store
        </h2>
        <p className="max-w-[520px] text-base leading-relaxed">
          Sell from the Thriftverse app, with your own store link at
          yourname.thriftverse.shop.
        </p>
        <Link
          href="/start-selling"
          className="bg-primary text-surface mt-1.5 inline-flex h-12 items-center rounded-full px-6 font-semibold"
        >
          Start selling
        </Link>
      </section>
    </div>
  );
}
