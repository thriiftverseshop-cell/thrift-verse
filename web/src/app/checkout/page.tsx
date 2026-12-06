'use client';

import CheckoutView, {
  type PlaceOrderInput,
} from '@/_components/checkout/CheckoutView';
import { placeCodOrder } from '@/actions/order-access';
import { initiateEsewaPayment, initiateFonepayPayment } from '@/actions/payment';
import { getProductById } from '@/actions/products';
import type { Product } from '@/types/database';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import MultiProductCheckout from './multi-product-page';

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [product, setProduct] = useState<Product | null>(null);
  const [isLoadingProduct, setIsLoadingProduct] = useState(true);

  // Check if this is a multi-product checkout (from cart)
  const storeId = searchParams.get('storeId');

  // Otherwise, continue with single-product checkout flow
  // Get product details from URL params
  const productId = searchParams.get('productId');
  const productName = searchParams.get('productName');
  const price = searchParams.get('price');
  const currency = searchParams.get('currency');
  const quantity = searchParams.get('quantity');

  // Fetch product details
  useEffect(() => {
    async function fetchProduct() {
      if (storeId || !productId) return;

      try {
        setIsLoadingProduct(true);
        const productData = await getProductById({ id: productId });
        if (productData) {
          setProduct(productData);
        }
      } catch (error) {
        console.error('Error fetching product:', error);
      } finally {
        setIsLoadingProduct(false);
      }
    }

    fetchProduct();
  }, [productId, storeId]);

  // If storeId exists, use multi-product checkout flow
  if (storeId) {
    return <MultiProductCheckout storeId={storeId} />;
  }

  // Validate required params
  if (!productId || !productName || !price || !currency || !quantity) {
    return (
      <div className="bg-background text-primary flex min-h-screen items-center justify-center px-6">
        <div className="text-center">
          <h1 className="mb-2 text-2xl font-extrabold tracking-[-0.03em]">
            Invalid checkout link
          </h1>
          <p className="text-muted mb-6">Missing product information. Please try again.</p>
          <button
            type="button"
            onClick={() => router.back()}
            className="bg-primary text-surface h-12 cursor-pointer rounded-full px-6 font-semibold"
          >
            Go back
          </button>
        </div>
      </div>
    );
  }

  const parsedQuantity = parseInt(quantity, 10);
  // Show the database price once the product loads. The URL's price is only a
  // placeholder until then, and the server never charges from it.
  const unitPrice = product?.price ?? parseFloat(price);
  const baseAmount = unitPrice * parsedQuantity;

  const placeOrder = ({
    method,
    data,
    shippingAddress,
    shippingOption,
    listShippingFee,
    offerCode,
  }: PlaceOrderInput) => {
    const order = {
      amount: baseAmount,
      productId,
      productName,
      quantity: parsedQuantity,
      buyer_name: data.buyer_name,
      buyer_email: data.buyer_email,
      shipping_address: shippingAddress,
      shippingOption,
      buyer_notes: data.buyer_notes,
      offerCode,
    };
    if (method === 'esewa') {
      return initiateEsewaPayment({
        ...order,
        taxAmount: 0,
        deliveryCharge: listShippingFee,
      });
    }
    return method === 'fonepay'
      ? initiateFonepayPayment({ ...order, shippingFee: listShippingFee })
      : placeCodOrder({ ...order, shippingFee: listShippingFee });
  };

  return (
    <CheckoutView
      lines={[
        {
          id: productId,
          name: product?.title || productName,
          price: unitPrice,
          quantity: parsedQuantity,
          image: product?.cover_image,
        },
      ]}
      linesLoading={isLoadingProduct}
      itemsTotal={baseAmount}
      currency={currency}
      sellerId={product?.store_id ?? null}
      back={{ href: `/product/${productId}`, label: 'Back to product' }}
      placeOrder={placeOrder}
    />
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div aria-hidden className="bg-background min-h-screen" />}>
      <CheckoutContent />
    </Suspense>
  );
}
