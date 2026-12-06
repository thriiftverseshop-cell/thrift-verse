import { formatProductPrice, getCurrencySymbol } from '@/utils/formatPrice';

interface PriceTagProps {
  price: number;
  currency: string;
  /** The struck-through price (the seller's original price, or the list price under a Thriftverse offer); marks the price as a deal. */
  originalPrice?: number | null;
  /** `lg` for the product page's price panel, `sm` for the phone buy bar. */
  size?: 'lg' | 'sm';
}

/**
 * The amount set large with the currency small beside it, so the number is
 * what the eye lands on. Deals go green, as on the app's cards.
 */
export default function PriceTag({
  price,
  currency,
  originalPrice,
  size = 'lg',
}: PriceTagProps) {
  const full = formatProductPrice(price, currency);
  const symbol = getCurrencySymbol(currency);
  const amount = full.replace(symbol, '').trim();
  const symbolFirst = full.startsWith(symbol);

  const symbolNode = (
    <span
      className={`font-bold opacity-70 ${
        size === 'lg' ? 'text-base md:text-lg' : 'text-xs'
      }`}
    >
      {symbol}
    </span>
  );

  return (
    <span
      className={`inline-flex items-baseline gap-1.5 ${
        originalPrice ? 'text-deal' : 'text-primary'
      }`}
    >
      {symbolFirst && symbolNode}
      <span
        className={`leading-none font-extrabold tabular-nums ${
          size === 'lg'
            ? 'text-[38px] tracking-[-0.04em] md:text-[44px]'
            : 'text-xl tracking-[-0.03em]'
        }`}
      >
        {amount}
      </span>
      {!symbolFirst && symbolNode}
    </span>
  );
}
