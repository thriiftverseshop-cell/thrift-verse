'use client';

import type { WatchProduct } from '@/actions/reels';
import { useCart } from '@/contexts/CartContext';
import toast from 'react-hot-toast';

/** Adds one of a tagged listing to the cart, up to what is in stock. */
export default function AddToCartButton({
  product,
  className,
}: {
  product: WatchProduct;
  className: string;
}) {
  const { addItem, getItemQuantity } = useCart();

  const add = () => {
    const quantity = getItemQuantity(product.store_id, product.id) + 1;
    if (quantity > product.availability_count) {
      toast.error('You already have all of these in your cart');
      return;
    }
    addItem(product.store_id, product.store_name, product.currency, {
      productId: product.id,
      productName: product.title,
      price: product.price,
      quantity,
      coverImage: product.cover_image || undefined,
      availabilityCount: product.availability_count,
    });
    toast.success('Added to cart');
  };

  return (
    <button type="button" onClick={add} className={`cursor-pointer ${className}`}>
      Add to cart
    </button>
  );
}
