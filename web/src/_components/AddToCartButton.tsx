'use client';

import { useCart } from '@/contexts/CartContext';
import { Check, Plus, ShoppingCart } from 'lucide-react';
import Link from 'next/link';
import toast from 'react-hot-toast';

interface AddToCartButtonProps {
  product: {
    id: string;
    title: string;
    price: number;
    cover_image: string | null;
    availability_count: number;
  };
  store: { id: string; name: string | null; currency: string | null };
  /** `plus` on the home rails, `bag` (a cart icon) on the explore pins. */
  icon?: 'plus' | 'bag';
  className?: string;
}

/**
 * The round cart button on a product photo. One tap adds one piece; a second
 * tap takes it back out, so a mis-tap on a grid costs nothing.
 */
export default function AddToCartButton({
  product,
  store,
  icon = 'plus',
  className = '',
}: AddToCartButtonProps) {
  const { isInitialized, isInCart, addItem, removeItem } = useCart();
  const added = isInitialized && isInCart(store.id, product.id);

  const toggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    // The button sits on top of the product link.
    e.preventDefault();
    e.stopPropagation();
    if (added) {
      removeItem(store.id, product.id);
      toast('Removed from cart');
      return;
    }
    addItem(store.id, store.name || 'Store', store.currency || 'NPR', {
      productId: product.id,
      productName: product.title,
      price: product.price,
      quantity: 1,
      coverImage: product.cover_image || undefined,
      availabilityCount: product.availability_count,
    });
    // CartContext.addItem reports add_to_cart itself.
    toast.success(
      (t) => (
        <span className="flex items-center gap-3">
          Added to cart
          <Link href="/cart" onClick={() => toast.dismiss(t.id)} className="font-bold underline">
            View cart
          </Link>
        </span>
      )
    );
  };

  const Icon = added ? Check : icon === 'bag' ? ShoppingCart : Plus;

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={added}
      aria-label={added ? `Remove ${product.title} from cart` : `Add ${product.title} to cart`}
      className={`flex cursor-pointer items-center justify-center rounded-full transition-colors ${
        added ? 'bg-primary text-surface' : 'bg-surface/95 text-primary hover:bg-surface'
      } ${className}`}
    >
      <Icon className="h-4 w-4" strokeWidth={added ? 2.6 : icon === 'bag' ? 2 : 2.4} aria-hidden />
    </button>
  );
}
