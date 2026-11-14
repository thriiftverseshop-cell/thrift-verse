import Link from 'next/link';

/** Expected heights in card widths, for the pin-board's column balancing. */
export const TRUST_CARD_HEIGHT = 1.15;
export const GUEST_CARD_HEIGHT = 0.85;

export function TrustCard() {
  return (
    <div className="bg-tint-sage text-primary flex flex-col gap-2 rounded-2xl p-4 sm:gap-3.5 sm:p-[22px]">
      <span
        aria-hidden
        className="bg-surface hidden h-11 w-11 items-center justify-center rounded-full sm:flex"
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z" />
          <path d="M9 12l2 2 4-4" />
        </svg>
      </span>
      <b className="text-base leading-[1.2] tracking-[-0.02em] sm:text-xl">
        Thriftverse Guarantee
      </b>
      <ul className="list-disc pl-[18px] text-xs leading-normal sm:text-sm sm:leading-[1.7]">
        <li>Refund if it’s not as described</li>
        <li>Pay cash when it arrives</li>
        <li>Every store is reviewed</li>
      </ul>
      <Link
        href="/return-refund-policy"
        className="text-xs font-bold underline sm:text-sm"
      >
        How it works
      </Link>
    </div>
  );
}

export function GuestCard() {
  return (
    <div className="bg-tint-sky text-primary flex flex-col gap-2 rounded-2xl p-4 sm:gap-3 sm:p-[22px]">
      <b className="text-base leading-[1.2] tracking-[-0.02em] sm:text-xl">
        No account needed
      </b>
      <ol className="list-decimal pl-[18px] text-xs leading-normal sm:text-sm sm:leading-[1.7]">
        <li>Add pieces to your cart</li>
        <li>Enter phone and address</li>
        <li>
          <Link href="/track-order" className="underline">
            Track your parcel
          </Link>{' '}
          with NCM
        </li>
      </ol>
    </div>
  );
}
