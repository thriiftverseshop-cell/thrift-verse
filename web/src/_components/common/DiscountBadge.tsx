interface DiscountBadgeProps {
  percent: number;
  /** Shown instead of the percent, e.g. "Rs 200" for a fixed Thriftverse offer. */
  text?: string;
  /** Positioning on the photo, e.g. "top-2 left-2". */
  className?: string;
}

/**
 * The saving on a product photo. A compact solid red pill.
 */
export default function DiscountBadge({ percent, text, className = '' }: DiscountBadgeProps) {
  return (
    <span
      className={`bg-deal-was absolute z-10 inline-flex h-[22px] items-center overflow-hidden rounded-full px-2 text-[11px] leading-none font-bold tracking-[-0.01em] text-white sm:h-6 sm:px-2.5 sm:text-xs ${className}`}
    >
      <span className="relative">
        −{text ?? `${percent}%`}
        <span className="ml-0.5 text-[9px] font-semibold uppercase opacity-90 sm:text-[10px]">off</span>
      </span>
    </span>
  );
}
