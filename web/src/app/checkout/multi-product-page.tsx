'use client';

import CheckoutView, {
  type PlaceOrderInput,
} from '@/_components/checkout/CheckoutView';
import { placeMultiProductCodOrder } from '@/actions/order-access';
import {
  initiateMultiProductEsewaPayment,
  initiateMultiProductFonepayPayment,
} from '@/actions/payment';
import { PAID_STORE_KEY } from '@/_components/checkout/PaidCartCleanup';
import { useCart } from '@/contexts/CartContext';
import type { StoreCart } from '@/types/cart';
import { getCheckoutPrices } from '@/actions/checkout-quote';
import Link from 'next/link';
import { useEffect, useState } from 'react';

interface MultiProductCheckoutProps {
  storeId: string;
}

/** Checkout for one store's cart: one order, one parcel, one payment. */
export default function MultiProductCheckout({
  storeId,
}: MultiProductCheckoutProps) {
  const { getStoreCart, clearStoreCart, isInitialized } = useCart();
  const liveCart = getStoreCart(storeId);
  // Clearing the cart just before leaving must not swap the page for the empty
  // state while the browser is on its way out.
  const [placedCart, setPlacedCart] = useState<StoreCart | null>(null);
  const cart = placedCart ?? liveCart;

  // The cart remembers each price from when the item was added; show today's
  // price instead, since that is what the order is charged at.
  const [livePrices, setLivePrices] = useState<Record<string, number>>({});
  const cartKey = cart?.items.map((item) => `${item.productId}:${item.quantity}`).join(',') ?? '';
  useEffect(() => {
    if (!cart || cart.items.length === 0 || placedCart) return;
    let cancelled = false;
    getCheckoutPrices(
      cart.items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
      cart.storeId
    ).then((result) => {
      if (!cancelled && result.ok) setLivePrices(result.prices);
    });
    return () => {
      cancelled = true;
    };
    // cartKey stands in for the cart's items.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartKey, cart?.storeId, placedCart]);
  const priceOf = (item: { productId: string; price: number }) =>
    livePrices[item.productId] ?? item.price;

  if (!isInitialized) {
    return <div aria-hidden className="bg-background min-h-screen" />;
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="bg-background text-primary flex min-h-screen items-center justify-center px-6">
        <div className="text-center">
          <h1 className="mb-2 text-2xl font-extrabold tracking-[-0.03em]">Your cart is empty</h1>
          <p className="text-muted mb-6">Add a piece to your cart to check out.</p>
          <Link
            href="/shop"
            className="bg-primary text-surface inline-flex h-12 items-center rounded-full px-6 font-semibold"
          >
            Keep shopping
          </Link>
        </div>
      </div>
    );
  }

  const placeOrder = ({
    method,
    data,
    shippingAddress,
    shippingOption,
    listShippingFee,
    offerCode,
  }: PlaceOrderInput) => {
    const order = {
      storeId: cart.storeId,
      items: cart.items,
      shippingFee: listShippingFee,
      shippingOption,
      buyer_name: data.buyer_name,
      buyer_email: data.buyer_email,
      shipping_address: shippingAddress,
      buyer_notes: data.buyer_notes,
      offerCode,
    };
    if (method === 'cod') return placeMultiProductCodOrder(order);
    const paid = { ...order, storeName: cart.storeName };
    return method === 'esewa'
      ? initiateMultiProductEsewaPayment(paid)
      : initiateMultiProductFonepayPayment(paid);
  };

  return (
    <CheckoutView
      lines={cart.items.map((item) => ({
        id: item.productId,
        name: item.productName,
        price: priceOf(item),
        quantity: item.quantity,
        image: item.coverImage,
      }))}
      itemsTotal={cart.items.reduce((sum, item) => sum + priceOf(item) * item.quantity, 0)}
      currency={cart.currency}
      sellerId={cart.storeId}
      storeName={cart.storeName}
      back={{ href: '/cart', label: 'Back to cart' }}
      placeOrder={placeOrder}
      onOrderPlaced={(method) => {
        if (method === 'cod') {
          setPlacedCart(cart);
          clearStoreCart(storeId);
          return;
        }
        // Paying online, the cart stays until the payment goes through: a
        // failed or cancelled payment comes back to it. The confirmation page
        // clears it (PaidCartCleanup).
        try {
          window.sessionStorage.setItem(PAID_STORE_KEY, storeId);
        } catch {
          /* then it stays in the cart, which is the safe side */
        }
      }}
    />
  );
}
