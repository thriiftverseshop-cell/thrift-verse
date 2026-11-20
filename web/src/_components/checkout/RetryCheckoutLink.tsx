'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { LAST_CHECKOUT_KEY } from './CheckoutView';

const noSubscribe = () => () => {};

function lastCheckout() {
  try {
    const path = window.sessionStorage.getItem(LAST_CHECKOUT_KEY);
    // Only a path on this site, never somewhere a stored value could point to.
    return path?.startsWith('/checkout') ? path : '/cart';
  } catch {
    return '/cart';
  }
}

/** Back to the checkout the payment started from, details and cart intact. */
export default function RetryCheckoutLink({ className }: { className: string }) {
  const href = useSyncExternalStore(noSubscribe, lastCheckout, () => '/cart');
  return (
    <Link href={href} className={className}>
      Try again
    </Link>
  );
}
