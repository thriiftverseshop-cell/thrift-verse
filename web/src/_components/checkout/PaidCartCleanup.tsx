'use client';

import { useCart } from '@/contexts/CartContext';
import { useEffect } from 'react';

/** The store whose cart is being paid for online; see multi-product-page. */
export const PAID_STORE_KEY = 'thriftverse:paying-store';

/**
 * On the confirmation page after an online payment: the payment went through,
 * so the store's cart can go now. Leaving it until here is what lets a failed
 * payment come back to a full cart.
 */
export default function PaidCartCleanup() {
  const { clearStoreCart, isInitialized } = useCart();

  useEffect(() => {
    if (!isInitialized) return;
    try {
      const storeId = window.sessionStorage.getItem(PAID_STORE_KEY);
      if (!storeId) return;
      window.sessionStorage.removeItem(PAID_STORE_KEY);
      clearStoreCart(storeId);
    } catch {
      /* storage unavailable: the cart simply stays */
    }
  }, [isInitialized, clearStoreCart]);

  return null;
}
