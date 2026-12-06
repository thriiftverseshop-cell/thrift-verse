interface DiscountBadgeProps {
  percent: number;
  /** Shown instead of the percent, e.g. "Rs 200" for a fixed Thriftverse offer. */
  text?: string;
  /** Positioning on the photo, e.g. "top-2 left-2". */
  className?: string;
}

/**
 * The saving on a product photo. Solid red with a white ring and a slow shine
 * sweep, so it is the first thing the eye lands on.
 */
export default function DiscountBadge({ percent, text, className = '' }: DiscountBadgeProps) {
  return (
    <span
      className={`bg-deal-was absolute z-10 inline-flex h-6 items-center gap-1 overflow-hidden rounded-full px-2.5 text-[11px] font-extrabold tracking-[-0.01em] text-white shadow-[0_6px_14px_-4px_rgba(199,62,29,0.75)] ring-2 ring-white sm:h-7 sm:px-3 sm:text-[13px] ${className}`}
    >
      <span aria-hidden className="animate-shine absolute inset-y-0 left-0 w-1/2 bg-white/40" />
      <span className="relative">
        −{text ?? `${percent}%`}
        <span className="ml-1 text-[9px] font-bold tracking-wide uppercase opacity-90 sm:text-[10px]">off</span>
      </span>
    </span>
  );
}
