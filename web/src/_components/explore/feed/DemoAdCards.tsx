import FadeImage from '@/_components/common/FadeImage';
import Link from 'next/link';

/**
 * DEMO ONLY - placeholder ad and campaign cards so the feed can be judged with
 * ads in it. Nothing here comes from the `ads` or `campaigns` tables.
 * Remove by setting this to false (or deleting this file and its usage in
 * ExploreContent) once real ads are wired up.
 */
export const SHOW_DEMO_ADS = true;

/** Expected heights in card widths, for the pin-board's column balancing. */
export const DEMO_SPONSORED_HEIGHT = 1.55;
export const DEMO_OFFER_HEIGHT = 0.95;
export const DEMO_CAMPAIGN_HEIGHT = 1.2;

function AdLabel({ children, light = false }: { children: React.ReactNode; light?: boolean }) {
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
        light ? 'bg-surface text-primary' : 'bg-primary/10 text-primary'
      }`}
    >
      {children}
    </span>
  );
}

/** Image ad from an outside advertiser (ads.kind = 'sponsored', style = 'image'). */
export function DemoSponsoredCard() {
  return (
    <Link prefetch={false} href="/" className="group text-primary flex flex-col gap-1.5 sm:gap-2">
      <span className="bg-tint-sand relative block aspect-[4/5] overflow-hidden rounded-2xl">
        <FadeImage
          src="https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=720&q=70&auto=format&fit=crop"
          alt=""
          className="object-cover group-hover:opacity-90"
          sizes="(max-width: 640px) 50vw, 240px"
        />
        <span className="absolute top-2 left-2 sm:top-3 sm:left-3">
          <AdLabel light>Sponsored</AdLabel>
        </span>
        <span className="bg-primary text-surface absolute bottom-2 left-2 rounded-full px-3 py-[7px] text-xs font-bold sm:bottom-3 sm:left-3 sm:text-[13px]">
          Shop the drop
        </span>
      </span>
      <span className="flex flex-col gap-0.5 px-0.5 sm:gap-[3px] sm:px-1">
        <span className="text-[13px] leading-[1.3] font-semibold sm:text-sm">
          Winter denim, restocked weekly
        </span>
        <span className="text-muted text-[11px] sm:text-xs">[Advertiser name]</span>
      </span>
    </Link>
  );
}

/** Offer ticket (ads.kind = 'offer', style = 'ticket'). */
export function DemoOfferCard() {
  return (
    <Link prefetch={false}
      href="/"
      className="bg-tint-butter text-primary relative flex flex-col gap-3 overflow-hidden rounded-2xl p-4 sm:p-[22px]"
    >
      <span>
        <AdLabel>Offer</AdLabel>
      </span>
      <span className="block text-xl leading-[1.05] font-extrabold tracking-[-0.03em] sm:text-[28px]">
        Free delivery this weekend
      </span>
      {/* Ticket perforation */}
      <span aria-hidden className="relative -mx-4 flex items-center sm:-mx-[22px]">
        <span className="bg-surface -ml-2.5 h-5 w-5 rounded-full" />
        <span className="border-primary/25 flex-1 border-t-2 border-dashed" />
        <span className="bg-surface -mr-2.5 h-5 w-5 rounded-full" />
      </span>
      <span className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold sm:text-sm">On orders over [amount]</span>
        <span className="bg-primary text-surface inline-flex h-9 shrink-0 items-center rounded-full px-3.5 text-[13px] font-semibold">
          Shop now
        </span>
      </span>
    </Link>
  );
}

/** Campaign entry card (the campaigns table, e.g. Lucky Lakh). */
export function DemoCampaignCard() {
  return (
    <Link prefetch={false}
      href="/"
      className="bg-primary text-surface flex min-h-[180px] flex-col justify-between gap-6 rounded-2xl p-4 sm:min-h-[260px] sm:p-[22px]"
    >
      <span>
        <AdLabel light>Campaign</AdLabel>
      </span>
      <span className="block">
        <span className="block text-xl leading-[1.05] font-extrabold tracking-[-0.03em] sm:text-[28px]">
          Lucky Lakh is live
        </span>
        <span className="text-surface/80 mt-2 hidden text-sm sm:block">
          Enter from the Thriftverse app before [end date] for a chance to win.
        </span>
        <span className="bg-surface text-primary mt-4 inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold">
          How to enter
        </span>
      </span>
    </Link>
  );
}
