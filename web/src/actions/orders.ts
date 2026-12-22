'use server';

import { sendProductNotReceivedEmail } from '@/lib/email/send';
import { sendPushNotification } from '@/lib/expo-push';
import { recordPlatformOfferUsage } from '@/lib/checkout/checkout-discount';
import { platformFundedEarnings } from '@/lib/checkout/offer-stacking';
import { orderAccessKey, samePhone } from '@/lib/order-access';
import { rateLimit } from '@/lib/rateLimit';
import { createServiceRoleClient } from '@/lib/supabase/server';
import { generateOrderCodeWithDate } from '@/lib/utils/order-code';
import {
  Order,
  OrderWithDetails,
  OrderWithItems,
  PaginatedResponse,
  ShippingAddress,
} from '@/types/database';
import { getSellerOrderUrl } from '@/utils/orderHelpers';
import { headers } from 'next/headers';
import {
  revalidateProduct,
  revalidateProducts,
  revalidateStorefront,
} from '@/lib/revalidate';
import { decrementProductAvailability } from './products';

/**
 * Resolve a seller's storefront username so its (now cached) page can be
 * pushed after a stock change.
 *
 * The Supabase webhook on `products` does the same thing independently. Both
 * paths are kept: the webhook covers edits made from the mobile app, this one
 * covers the case where the webhook is not configured. A double push is
 * harmless; a missed one shows stale stock for an hour.
 */
async function storeUsernameForSeller(
  sellerId: string
): Promise<string | undefined> {
  try {
    const supabase = createServiceRoleClient();
    const { data } = await supabase
      .from('profiles')
      .select('store_username')
      .eq('id', sellerId)
      .maybeSingle();
    return data?.store_username ?? undefined;
  } catch (error) {
    console.error('Could not resolve storefront for seller', sellerId, error);
    return undefined;
  }
}


interface CreateOrderParams {
  seller_id: string;
  product_id: string;
  quantity: number;
  buyer_email: string;
  buyer_name: string;
  shipping_address: ShippingAddress;
  transaction_code?: string | null;
  transaction_uuid?: string | null;
  amount: number;
  items_subtotal?: number;
  discounted_items_total?: number;
  shipping_fee?: number;
  shipping_option?: 'home' | 'branch' | null;
  payment_method?: string;
  status?: 'pending' | 'completed' | 'cancelled' | 'refunded';
  buyer_notes?: string | null;
  offer_code_id?: string | null;
  offer_code_text?: string | null;
  offer_discount_percent?: number | null;
  offer_discount_amount?: number | null;
  // Admin (platform-wide) offer support. When offer_source === 'admin', the
  // platform funds the discount: the seller earns on the FULL item subtotal and
  // the discount is netted out of the platform's cut (mirrors the COD RPC).
  offer_source?: 'seller' | 'admin' | null;
  admin_offer_code_id?: string | null;
  // Free-delivery campaign support (mobile migration 040). Orthogonal to the
  // offer code above: a code discounts ITEMS, a campaign discounts SHIPPING,
  // and an order can carry both. `shipping_fee` is what the buyer PAID, so a
  // covered order stores 0 there and the waived amount here.
  free_delivery_campaign_id?: string | null;
  delivery_discount_amount?: number | null;
  // Make an offer (mobile migration 068): the accepted offer this order was
  // priced at. `items_subtotal` is then the negotiated price, and the caller
  // settles the offer (settle_price_offer_payment) once the order exists.
  price_offer_id?: string | null;
  // Thriftverse offer (mobile migration 072): a discount Thriftverse pays for,
  // automatic or by code. Platform-funded like an admin promo code: the seller
  // earns on the full item subtotal. Usage is recorded here once the order
  // exists (record_platform_offer_usage, idempotent per order).
  platform_offer_id?: string | null;
  platform_offer_discount?: number | null;
  // The checkout's hold on that offer (migration 074): COD's own key, or the
  // payment's transaction id. It becomes this order's usage.
  platform_offer_hold_key?: string | null;
}

interface OrderItemInput {
  product_id: string;
  product_name: string;
  quantity: number;
  price: number;
  cover_image?: string | null;
  /** This line's Thriftverse offer discount (unit discount × quantity). */
  discount_amount?: number | null;
}

interface CreateMultiProductOrderParams {
  seller_id: string;
  items: OrderItemInput[];
  buyer_email: string;
  buyer_name: string;
  shipping_address: ShippingAddress;
  transaction_code?: string | null;
  transaction_uuid?: string | null;
  total_amount: number; // Total including all items + shipping
  items_subtotal?: number;
  discounted_items_total?: number;
  shipping_fee?: number;
  shipping_option?: 'home' | 'branch' | null;
  payment_method?: string;
  status?: 'pending' | 'completed' | 'cancelled' | 'refunded';
  buyer_notes?: string | null;
  offer_code_id?: string | null;
  offer_code_text?: string | null;
  offer_discount_percent?: number | null;
  offer_discount_amount?: number | null;
  // Admin promo code (platform-funded), as in CreateOrderParams.
  offer_source?: 'seller' | 'admin' | null;
  admin_offer_code_id?: string | null;
  free_delivery_campaign_id?: string | null;
  delivery_discount_amount?: number | null;
  // Thriftverse offer (072); per-line discounts ride on items[].discount_amount.
  platform_offer_id?: string | null;
  platform_offer_discount?: number | null;
  platform_offer_hold_key?: string | null;
}

function roundCurrency(value: number) {
  return Math.round(value * 100) / 100;
}

/**
 * Make an offer (mobile migration 068): mark the accepted offer an eSewa
 * payment was booked at as used and link it to the order. The buyer has
 * ALREADY PAID, so this never fails the order: an error or a `false` result
 * (offer already used by another order, withdrawn, ...) is logged for admin
 * and the order stands at what was paid.
 */
async function settlePriceOfferPayment(
  supabase: ReturnType<typeof createServiceRoleClient>,
  params: { offerId: string; orderId: string; unitPrice: number }
): Promise<void> {
  try {
    const { data, error } = await supabase.rpc('settle_price_offer_payment', {
      p_offer_id: params.offerId,
      p_order_id: params.orderId,
      p_unit_price: params.unitPrice,
    });
    if (error) {
      console.error('Failed to settle price offer for paid order', {
        ...params,
        error,
      });
    } else if (data !== true) {
      console.error(
        'Price offer not settled (already used or no longer accepted); order kept at the paid price',
        params
      );
    }
  } catch (error) {
    console.error('Settling price offer threw', { ...params, error });
  }
}

interface GetOrdersParams {
  seller_id?: string;
  status?: 'pending' | 'completed' | 'cancelled' | 'refunded';
  limit?: number;
  offset?: number;
}

/**
 * Create a new order after successful payment
 */
export async function createOrder(
  params: CreateOrderParams
): Promise<{ success: boolean; order?: Order; error?: string }> {
  try {
    const supabase = createServiceRoleClient();

    // Generate unique order code - use transaction_uuid if available, otherwise generate random string
    const orderCodeSeed =
      params.transaction_uuid ||
      `cod-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    const orderCode = generateOrderCodeWithDate(orderCodeSeed);

    // Calculate product cost after any offer discount, excluding shipping.
    const shippingFee = params.shipping_fee || 0;
    const itemsSubtotal = params.items_subtotal ?? params.amount - shippingFee;
    const discountedItemsTotal =
      params.discounted_items_total ?? params.amount - shippingFee;
    const paymentMethod = params.payment_method || 'eSewa';

    // Platform commission is worked out at 5% here; the orders trigger
    // (migration 085) re-does it with the seller's own rate (store /
    // influencer / closet, admin Settings → Payments) and saves that rate.
    // Offer math is applied before commission; shipping is excluded.
    const platformFeeRate = 0.05;
    const isAdminOffer = params.offer_source === 'admin';
    const platformOfferDiscount = roundCurrency(
      Number(params.platform_offer_discount ?? 0) || 0
    );
    const isPlatformOffer =
      Boolean(params.platform_offer_id) && platformOfferDiscount > 0;
    let platformEarnings: number;
    let sellersEarning: number;
    if (isAdminOffer || isPlatformOffer) {
      // Platform funds the discount: seller earns on the FULL subtotal, and the
      // discount is netted out of the platform's cut (can go negative).
      ({ sellersEarning, platformEarnings } = platformFundedEarnings({
        itemsSubtotal,
        discount: roundCurrency(itemsSubtotal - discountedItemsTotal),
        feeRate: platformFeeRate,
      }));
    } else {
      // Seller code (or no code): seller absorbs the discount (original math).
      platformEarnings = roundCurrency(discountedItemsTotal * platformFeeRate);
      sellersEarning = roundCurrency(discountedItemsTotal - platformEarnings);
    }

    // A free-delivery campaign is a PLATFORM subsidy: ThriftVerse pays the
    // courier on the buyer's behalf, so the waived fee comes out of the
    // platform's cut and the seller's earning is untouched (mirrors the money
    // math in create_buyer_cod_order, migration 042).
    const deliveryDiscount = roundCurrency(params.delivery_discount_amount || 0);
    if (deliveryDiscount > 0) {
      platformEarnings = roundCurrency(platformEarnings - deliveryDiscount);
    }

    const { data, error } = await supabase
      .from('orders')
      .insert({
        seller_id: params.seller_id,
        product_id: params.product_id,
        quantity: params.quantity,
        buyer_email: params.buyer_email,
        buyer_name: params.buyer_name,
        shipping_address: params.shipping_address,
        transaction_code: params.transaction_code || null,
        transaction_uuid: params.transaction_uuid || null,
        amount: params.amount,
        items_subtotal: itemsSubtotal,
        discounted_items_total: discountedItemsTotal,
        shipping_fee: shippingFee,
        shipping_option: params.shipping_option || null,
        payment_method: paymentMethod,
        status: params.status || 'pending',
        order_code: orderCode,
        sellers_earning: sellersEarning,
        platform_earnings: platformEarnings,
        buyer_notes: params.buyer_notes || null,
        // offer_code_id only ever references a SELLER code (FK-safe); admin
        // codes are tracked via admin_offer_code_id + offer_source.
        offer_code_id: isAdminOffer ? null : params.offer_code_id || null,
        offer_code_text: params.offer_code_text || null,
        offer_discount_percent: params.offer_discount_percent ?? null,
        offer_discount_amount: params.offer_discount_amount ?? null,
        admin_offer_code_id: isAdminOffer
          ? params.admin_offer_code_id || null
          : null,
        offer_source: params.offer_source ?? null,
        free_delivery_campaign_id: params.free_delivery_campaign_id || null,
        delivery_discount_amount: deliveryDiscount > 0 ? deliveryDiscount : null,
        // Only written for offer orders, so a database without migration 068
        // keeps accepting every other order.
        ...(params.price_offer_id
          ? { price_offer_id: params.price_offer_id }
          : {}),
        // Same for a Thriftverse offer (072).
        ...(isPlatformOffer
          ? {
              platform_offer_id: params.platform_offer_id,
              platform_offer_discount: platformOfferDiscount,
            }
          : {}),
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating order:', error);
      return {
        success: false,
        error: error.message,
      };
    }

    if (isPlatformOffer) {
      await recordPlatformOfferUsage({
        offerId: params.platform_offer_id!,
        orderId: data.id,
        buyerEmail: params.buyer_email,
        discount: platformOfferDiscount,
        holdKey: params.platform_offer_hold_key,
      });
    }

    // Settle a make-an-offer price BEFORE the stock decrement below. Taking
    // the last unit fires the products trigger (migration 067) that closes
    // every live negotiation on the item as "sold out", which would close the
    // very offer this buyer just paid at and tell them the item sold.
    if (params.price_offer_id) {
      await settlePriceOfferPayment(supabase, {
        offerId: params.price_offer_id,
        orderId: data.id,
        unitPrice: roundCurrency(itemsSubtotal / Math.max(params.quantity, 1)),
      });
    }

    // Decrement product availability after successful order creation
    const inventoryResult = await decrementProductAvailability(
      params.product_id,
      params.quantity
    );

    if (!inventoryResult.success) {
      console.error('Failed to update inventory:', inventoryResult.error);
    } else {
      // Push the new stock level (and any "Sold Out" badge) to the cached
      // product page and listings immediately, rather than leaving it to the
      // page's TTL.
      revalidateProduct(params.product_id);
      revalidateStorefront(
        (await storeUsernameForSeller(params.seller_id)) ?? ''
      );
    }

    // Send push notification to seller (non-blocking)
    try {
      const [{ data: seller }, { data: product }] = await Promise.all([
        supabase
          .from('profiles')
          .select('expo_push_tokens, config')
          .eq('id', params.seller_id)
          .single(),
        supabase
          .from('products')
          .select('title')
          .eq('id', params.product_id)
          .single(),
      ]);

      const productName = product?.title || 'Unknown product';
      const notifTitle = `${params.buyer_name} ordered ${productName}`;
      const qtyInfo = params.quantity > 1 ? `Qty: ${params.quantity} · ` : '';
      const notifBody = `${qtyInfo}Rs.${params.amount.toLocaleString()} · #${orderCode}`;

      // Send push notification if not muted
      if (!seller?.config?.notifications_muted) {
        const tokens: string[] = seller?.expo_push_tokens ?? [];
        if (tokens.length > 0) {
          await sendPushNotification({
            to: tokens,
            title: notifTitle,
            body: notifBody,
            data: {
              order_id: data.id,
              status: 'pending',
              product_title: productName,
              buyer_name: params.buyer_name,
              amount: String(params.amount),
            },
          });
          console.log(
            'New order notification sent to seller:',
            params.seller_id
          );
        }
      }

      // Insert in-app notification (always, regardless of mute) — unless the
      // database already did: migration 090's trigger writes this same row
      // for every single-product order.
      const { data: existing } = await supabase
        .from('notifications')
        .select('id')
        .eq('user_id', params.seller_id)
        .eq('type', 'new_order')
        .eq('data->>order_id', data.id)
        .limit(1);
      if (!existing?.length) {
        await supabase.from('notifications').insert({
          user_id: params.seller_id,
          title: notifTitle,
          body: notifBody,
          type: 'new_order',
          data: {
            href: `/order/${data.id}`,
            order_id: data.id,
            status: 'pending',
            product_title: productName,
            buyer_name: params.buyer_name,
            amount: String(params.amount),
          },
        });
      }
    } catch (notifError) {
      // Don't fail order creation if notification fails
      console.error('Failed to send new order notification:', notifError);
    }

    return {
      success: true,
      order: data,
    };
  } catch (error) {
    console.error('Failed to create order:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create order',
    };
  }
}

/**
 * Create a new multi-product order after successful payment
 * This supports multiple products in a single order
 */
export async function createMultiProductOrder(
  params: CreateMultiProductOrderParams
): Promise<{ success: boolean; order?: Order; error?: string }> {
  try {
    const supabase = createServiceRoleClient();

    // Generate unique order code
    const orderCodeSeed =
      params.transaction_uuid ||
      `cod-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    const orderCode = generateOrderCodeWithDate(orderCodeSeed);

    // Calculate totals
    const shippingFee = params.shipping_fee || 0;
    const itemsSubtotal =
      params.items_subtotal ??
      params.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const discountedItemsTotal = params.discounted_items_total ?? itemsSubtotal;
    const rawItemsTotal = params.items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );
    const paymentMethod = params.payment_method || 'eSewa';

    // Verify total_amount matches calculated total
    if (
      Math.abs(params.total_amount - (discountedItemsTotal + shippingFee)) >
      0.01
    ) {
      console.error('Amount mismatch:', {
        provided: params.total_amount,
        calculated: discountedItemsTotal + shippingFee,
      });
    }

    // 5% here; the orders trigger (085) applies the seller's own rate.
    const platformFeeRate = 0.05;
    const isAdminOffer = params.offer_source === 'admin';
    const platformOfferDiscount = roundCurrency(
      Number(params.platform_offer_discount ?? 0) || 0
    );
    const isPlatformOffer =
      Boolean(params.platform_offer_id) && platformOfferDiscount > 0;
    let platformEarnings: number;
    let sellersEarning: number;
    if (isAdminOffer || isPlatformOffer) {
      // Platform-funded (promo code or Thriftverse offer): the seller earns on
      // the FULL subtotal and the discount comes out of the platform's cut.
      ({ sellersEarning, platformEarnings } = platformFundedEarnings({
        itemsSubtotal,
        discount: roundCurrency(itemsSubtotal - discountedItemsTotal),
        feeRate: platformFeeRate,
      }));
    } else {
      // Seller code (or no code): the seller absorbs the discount.
      platformEarnings = roundCurrency(discountedItemsTotal * platformFeeRate);
      sellersEarning = roundCurrency(discountedItemsTotal - platformEarnings);
    }

    // A covered delivery is a platform subsidy — it comes out of the platform's
    // cut, never the seller's, so sellersEarning above is deliberately computed
    // before this and left alone.
    const deliveryDiscount = roundCurrency(params.delivery_discount_amount || 0);
    if (deliveryDiscount > 0) {
      platformEarnings = roundCurrency(platformEarnings - deliveryDiscount);
    }

    // Create order (product_id is NULL for multi-product orders)
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .insert({
        seller_id: params.seller_id,
        product_id: null, // NULL indicates multi-product order
        quantity: params.items.reduce((sum, item) => sum + item.quantity, 0), // Total quantity
        buyer_email: params.buyer_email,
        buyer_name: params.buyer_name,
        shipping_address: params.shipping_address,
        transaction_code: params.transaction_code || null,
        transaction_uuid: params.transaction_uuid || null,
        amount: params.total_amount,
        items_subtotal: itemsSubtotal,
        discounted_items_total: discountedItemsTotal,
        shipping_fee: shippingFee,
        shipping_option: params.shipping_option || null,
        payment_method: paymentMethod,
        status: params.status || 'pending',
        order_code: orderCode,
        sellers_earning: sellersEarning,
        platform_earnings: platformEarnings,
        buyer_notes: params.buyer_notes || null,
        // offer_code_id only ever references a SELLER code (FK-safe); promo
        // codes are tracked via admin_offer_code_id + offer_source.
        offer_code_id: isAdminOffer ? null : params.offer_code_id || null,
        offer_code_text: params.offer_code_text || null,
        offer_discount_percent: params.offer_discount_percent ?? null,
        offer_discount_amount: params.offer_discount_amount ?? null,
        admin_offer_code_id: isAdminOffer
          ? params.admin_offer_code_id || null
          : null,
        offer_source: params.offer_source ?? null,
        free_delivery_campaign_id: params.free_delivery_campaign_id || null,
        delivery_discount_amount: deliveryDiscount > 0 ? deliveryDiscount : null,
        // Only written when a Thriftverse offer applies, so a database without
        // migration 072 keeps accepting every other order.
        ...(isPlatformOffer
          ? {
              platform_offer_id: params.platform_offer_id,
              platform_offer_discount: platformOfferDiscount,
            }
          : {}),
      })
      .select()
      .single();

    if (orderError || !order) {
      console.error('Error creating order:', orderError);
      return {
        success: false,
        error: orderError?.message || 'Failed to create order',
      };
    }

    // Create order items. discount_amount (072) is the line's Thriftverse
    // offer discount; it is set on every row (0 for lines the offer doesn't
    // cover), and only when an offer applies, for the same reason as above.
    const orderItems = params.items.map((item) => ({
      order_id: order.id,
      product_id: item.product_id,
      product_name: item.product_name,
      quantity: item.quantity,
      price: item.price,
      cover_image: item.cover_image || null,
      ...(isPlatformOffer
        ? { discount_amount: roundCurrency(Number(item.discount_amount ?? 0) || 0) }
        : {}),
    }));

    const { error: itemsError } = await supabase
      .from('order_items')
      .insert(orderItems);

    if (itemsError) {
      console.error('Error creating order items:', itemsError);
      // Rollback: delete the order
      await supabase.from('orders').delete().eq('id', order.id);
      return {
        success: false,
        error: 'Failed to create order items',
      };
    }

    // After the items, so a rolled-back order never holds an offer use.
    if (isPlatformOffer) {
      await recordPlatformOfferUsage({
        offerId: params.platform_offer_id!,
        orderId: order.id,
        buyerEmail: params.buyer_email,
        discount: platformOfferDiscount,
        holdKey: params.platform_offer_hold_key,
      });
    }

    // Decrement product availability for each item.
    //
    // Revalidation is collected and flushed once after the loop rather than
    // called per item: revalidateProduct() busts the whole catalogue, so doing
    // it inside the loop rebuilt every generated landing page and the sitemap
    // once per item in the order. See lib/revalidate.
    const decrementedProductIds: string[] = [];
    for (const item of params.items) {
      const inventoryResult = await decrementProductAvailability(
        item.product_id,
        item.quantity
      );

      if (!inventoryResult.success) {
        console.error(
          'Failed to update inventory for product:',
          item.product_id
        );
      } else {
        decrementedProductIds.push(item.product_id);
      }
    }
    revalidateProducts(decrementedProductIds);
    if (decrementedProductIds.length > 0) {
      revalidateStorefront(
        (await storeUsernameForSeller(params.seller_id)) ?? ''
      );
    }

    // Send push notification to seller (non-blocking)
    try {
      const [{ data: seller }, { data: firstProduct }] = await Promise.all([
        supabase
          .from('profiles')
          .select('expo_push_tokens, config')
          .eq('id', params.seller_id)
          .single(),
        supabase
          .from('products')
          .select('title')
          .eq('id', params.items[0].product_id)
          .single(),
      ]);

      const itemsCount = params.items.length;
      const totalQty = params.items.reduce(
        (sum, item) => sum + item.quantity,
        0
      );
      const productName =
        itemsCount > 1
          ? `${firstProduct?.title || 'Product'} and ${itemsCount - 1} more item${itemsCount > 2 ? 's' : ''}`
          : params.items[0].product_name;

      const notifTitle =
        itemsCount > 1
          ? `${params.buyer_name} placed an order · ${itemsCount} items`
          : `${params.buyer_name} ordered ${params.items[0].product_name}`;
      const qtyInfo =
        totalQty > 1 && itemsCount === 1 ? `Qty: ${totalQty} · ` : '';
      const notifBody =
        itemsCount > 1
          ? `${productName} · Rs.${params.total_amount.toLocaleString()} · #${orderCode}`
          : `${qtyInfo}Rs.${params.total_amount.toLocaleString()} · #${orderCode}`;

      // Send push notification if not muted
      if (!seller?.config?.notifications_muted) {
        const tokens: string[] = seller?.expo_push_tokens ?? [];
        if (tokens.length > 0) {
          await sendPushNotification({
            to: tokens,
            title: notifTitle,
            body: notifBody,
            data: {
              order_id: order.id,
              status: 'pending',
              product_title: productName,
              buyer_name: params.buyer_name,
              amount: String(params.total_amount),
            },
          });
          console.log(
            'New order notification sent to seller:',
            params.seller_id
          );
        }
      }

      // Insert in-app notification
      await supabase.from('notifications').insert({
        user_id: params.seller_id,
        title: notifTitle,
        body: notifBody,
        type: 'new_order',
        data: {
          href: `/order/${order.id}`,
          order_id: order.id,
          status: 'pending',
          product_title: productName,
          buyer_name: params.buyer_name,
          amount: String(params.total_amount),
        },
      });
    } catch (notifError) {
      console.error('Failed to send new order notification:', notifError);
    }

    return {
      success: true,
      order,
    };
  } catch (error) {
    console.error('Failed to create multi-product order:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create order',
    };
  }
}

/**
 * Get orders with optional filtering
 */
export async function getOrders(
  params?: GetOrdersParams
): Promise<PaginatedResponse<OrderWithDetails>> {
  try {
    const supabase = createServiceRoleClient();

    let query = supabase
      .from('orders')
      .select(
        `
        *,
        seller:profiles!seller_id(id, name, store_username),
        product:products(id, title, cover_image, price)
      `,
        { count: 'exact' }
      )
      .order('created_at', { ascending: false });

    if (params?.seller_id) {
      query = query.eq('seller_id', params.seller_id);
    }

    if (params?.status) {
      query = query.eq('status', params.status);
    }

    if (params?.limit) {
      query = query.limit(params.limit);
    }

    if (params?.offset) {
      const rangeEnd = params.offset + (params.limit || 10) - 1;
      query = query.range(params.offset, rangeEnd);
    }

    const { data, error, count } = await query;

    if (error) {
      console.error('Error fetching orders:', error);
      throw new Error(error.message);
    }

    return { data: data || [], count };
  } catch (error) {
    console.error('Failed to fetch orders:', error);
    throw error;
  }
}

/**
 * Get a single order by ID
 */
export async function getOrderById(
  orderId: string
): Promise<OrderWithDetails | null> {
  try {
    const supabase = createServiceRoleClient();

    const { data, error } = await supabase
      .from('orders')
      .select(
        `
        *,
        seller:profiles!seller_id(id, name, store_username),
        product:products(id, title, cover_image, price)
      `
      )
      .eq('id', orderId)
      .maybeSingle();

    if (error) {
      console.error('Error fetching order by ID:', error);
      return null;
    }

    return data;
  } catch (error) {
    console.error('Failed to fetch order by ID:', error);
    return null;
  }
}

/**
 * Get a single order by ID with order items
 */
export async function getOrderWithItems(
  orderId: string
): Promise<OrderWithItems | null> {
  try {
    const supabase = createServiceRoleClient();

    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select(
        `
        *,
        seller:profiles!seller_id(id, name, store_username, currency)
      `
      )
      .eq('id', orderId)
      .maybeSingle();

    if (orderError || !order) {
      console.error('Error fetching order:', orderError);
      return null;
    }

    // Fetch order items
    const { data: items, error: itemsError } = await supabase
      .from('order_items')
      .select('*')
      .eq('order_id', orderId)
      .order('created_at', { ascending: true });

    if (itemsError) {
      console.error('Error fetching order items:', itemsError);
      return null;
    }

    return {
      ...order,
      order_items: items || [],
    } as OrderWithItems;
  } catch (error) {
    console.error('Failed to fetch order with items:', error);
    return null;
  }
}

/**
 * Get order by transaction UUID
 */
export async function getOrderByTransactionUuid(
  transactionUuid: string
): Promise<Order | null> {
  try {
    const supabase = createServiceRoleClient();

    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('transaction_uuid', transactionUuid)
      .maybeSingle();

    if (error) {
      console.error('Error fetching order by transaction UUID:', error);
      return null;
    }

    return data;
  } catch (error) {
    console.error('Failed to fetch order by transaction UUID:', error);
    return null;
  }
}

/**
 * Update order status
 */
export async function updateOrderStatus(
  orderId: string,
  status: 'pending' | 'completed' | 'cancelled' | 'refunded'
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = createServiceRoleClient();

    const { error } = await supabase
      .from('orders')
      .update({ status })
      .eq('id', orderId);

    if (error) {
      console.error('Error updating order status:', error);
      return {
        success: false,
        error: error.message,
      };
    }

    return { success: true };
  } catch (error) {
    console.error('Failed to update order status:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to update order',
    };
  }
}

/**
 * Report product not received - sends emergency alert email to seller
 */
export async function reportProductNotReceived(
  orderId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = createServiceRoleClient();

    // Get order details with seller and product information
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select(
        `
        *,
        seller:profiles!seller_id(id, name, store_username, currency),
        product:products(id, title, cover_image, price)
      `
      )
      .eq('id', orderId)
      .single();

    if (orderError || !order) {
      console.error('Error fetching order:', orderError);
      return {
        success: false,
        error: 'Order not found',
      };
    }

    // Get seller email from auth.users
    const { data: authUser, error: authError } =
      await supabase.auth.admin.getUserById(order.seller_id);

    if (authError || !authUser?.user?.email) {
      console.error('Error fetching seller email:', authError);
      return {
        success: false,
        error: 'Seller email not found',
      };
    }

    const sellerEmail = authUser.user.email;

    // Send the emergency alert email to the seller
    const emailResult = await sendProductNotReceivedEmail({
      to: sellerEmail,
      sellerName:
        order.seller?.name || order.seller?.store_username || 'Seller',
      orderCode: order.order_code || order.id,
      orderDate: new Date(order.created_at).toLocaleDateString(),
      orderDetailsUrl: getSellerOrderUrl(order.id),
    });

    if (!emailResult.success) {
      console.error(
        'Error sending product not received email:',
        emailResult.error
      );
      return {
        success: false,
        error: 'Failed to send alert email',
      };
    }

    console.log(
      'Product not received alert sent successfully for order:',
      orderId
    );

    return { success: true };
  } catch (error) {
    console.error('Failed to report product not received:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to send alert',
    };
  }
}

/**
 * Find an order by order_code or UUID for public order tracking
 */
export async function findOrderByCodeOrId(
  query: string,
  mobile: string
): Promise<{ id: string; key: string } | null> {
  const trimmed = query.trim();
  if (!trimmed) return null;

  // An order holds a buyer's address and phone, so a code alone isn't enough
  // to open it: the number it was placed with has to match too.
  const list = await headers();
  const ip = list.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
  if (!rateLimit(`order-track-ip:${ip}`, { limit: 20, windowMs: 15 * 60_000 }).ok) {
    return null;
  }

  try {
    const supabase = createServiceRoleClient();

    // Order codes are stored with a '#' prefix (e.g. #TV-260102-101528-VCBZ).
    // Accept input with or without the '#' by trying both variants.
    const withHash = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
    const withoutHash = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;

    const { data: byCode } = await supabase
      .from('orders')
      .select('id, shipping_address')
      .in('order_code', [withHash, withoutHash])
      .maybeSingle();

    // Fallback: try matching by UUID
    const { data: byId } = byCode
      ? { data: null }
      : await supabase
          .from('orders')
          .select('id, shipping_address')
          .eq('id', trimmed)
          .maybeSingle();

    const order = byCode ?? byId;
    if (!order || !samePhone(mobile, order.shipping_address?.phone)) return null;
    return { id: order.id, key: orderAccessKey(order.id) };
  } catch {
    return null;
  }
}
