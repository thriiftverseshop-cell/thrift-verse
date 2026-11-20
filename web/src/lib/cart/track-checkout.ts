import { AnalyticsEvents, trackEvent } from '@/lib/analytics/events';
import type { StoreCart } from '@/types/cart';

/** The checkout-start events, fired wherever a cart heads to checkout. */
export function trackCheckoutStart(cart: StoreCart) {
  trackEvent(AnalyticsEvents.CHECKOUT_START, {
    store_id: cart.storeId,
    item_count: cart.items.length,
  });
  trackEvent(AnalyticsEvents.BEGIN_CHECKOUT, {
    currency: cart.currency,
    value: cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    items: cart.items.map((item) => ({
      item_id: item.productId,
      item_name: item.productName,
      item_brand: cart.storeName,
      price: item.price,
      quantity: item.quantity,
    })),
  });
}
