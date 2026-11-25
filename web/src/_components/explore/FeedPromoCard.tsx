'use client';

import Link from 'next/link';

interface FeedPromo {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  cta: string;
  /** Tailwind background class for the card's pastel tint. */
  tint: string;
  /** Where the card links; without one it opens the "find my finds" quiz. */
  href?: string;
}

const SELL: FeedPromo = {
  id: 'sell',
  eyebrow: 'Sell & earn',
  title: 'Turn your closet into cash',
  body: 'List preloved pieces in minutes. We handle eSewa payouts, NCM shipping and orders.',
  cta: 'Get registered',
  tint: 'bg-tint-peach',
  href: '/start-selling',
};

const DISCOVER: FeedPromo = {
  id: 'discover',
  eyebrow: 'Personalized picks',
  title: 'Not sure where to start?',
  body: 'Answer four quick questions and we’ll surface finds picked for you.',
  cta: 'Find my finds',
  tint: 'bg-tint-lilac',
};

const COINS: FeedPromo = {
  id: 'coins',
  eyebrow: 'Welcome gift',
  title: 'Join today, get 200 Thrift Coins',
  body: 'Create your account on the Thriftverse app and spend the bonus on preloved finds.',
  cta: 'Claim your coins',
  tint: 'bg-tint-butter',
  href: '/start-selling',
};

/**
 * Promo tiles scattered through the unfiltered product feed. They replaced the
 * hero carousel and discover banner that used to stack above the grid.
 */
export const FEED_PROMOS: FeedPromo[] = [SELL, DISCOVER, COINS];

/** Expected height in card widths, for the pin-board's column balancing. */
export const FEED_PROMO_HEIGHT = 1.2;

interface FeedPromoCardProps {
  promo: FeedPromo;
  onDiscover: () => void;
}

export default function FeedPromoCard({ promo, onDiscover }: FeedPromoCardProps) {
  const className = `${promo.tint} text-primary flex min-h-[180px] w-full flex-col justify-between gap-[30px] rounded-2xl p-4 text-left sm:min-h-[260px] sm:gap-10 sm:p-[22px]`;

  const content = (
    <>
      <span className="text-[10px] font-bold tracking-[0.06em] uppercase sm:text-xs">
        {promo.eyebrow}
      </span>
      <span className="block">
        <span className="block text-xl leading-[1.1] font-extrabold tracking-[-0.02em] sm:text-[28px] sm:leading-[1.05] sm:tracking-[-0.03em]">
          {promo.title}
        </span>
        <span className="mt-2 hidden text-sm sm:block">{promo.body}</span>
        <span className="bg-primary text-surface mt-4 inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold">
          {promo.cta}
        </span>
      </span>
    </>
  );

  return promo.href ? (
    <Link prefetch={false} href={promo.href} className={className}>
      {content}
    </Link>
  ) : (
    <button type="button" onClick={onDiscover} className={`${className} cursor-pointer`}>
      {content}
    </button>
  );
}
