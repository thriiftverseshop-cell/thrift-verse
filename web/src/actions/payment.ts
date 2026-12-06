'use server';

import { sendOrderEmails } from '@/lib/email/send';
import {
  createSignatureMessage,
  generateEsewaSignature,
  generateTransactionUuid,
  getEsewaConfig,
  verifyEsewaSignature,
  type EsewaPaymentParams,
} from '@/lib/esewa/utils';
import {
  generateFonepayPaymentUrl,
  generateFonepaySignature,
  generatePaymentReferenceNumber,
  getFonepayConfig,
  getFonepayDate,
  verifyFonepayResponse,
  type FonepayPaymentParams,
} from '@/lib/fonepay/utils';
import { createServiceRoleClient } from '@/lib/supabase/server';
import { quoteCheckoutLines, shippingFeeFor } from '@/lib/checkout/server-pricing';
import {
  appliedPlatformOffer,
  orderDiscountFields,
  paymentMetadataDiscountFields,
  HOLD_TTL_SECONDS,
  recordCodeUsageForOrder,
  releasePlatformOfferHold,
  resolveCheckoutDiscount,
} from '@/lib/checkout/checkout-discount';
import {
  checkPlatformOfferSnapshot,
  lineDiscountMap,
} from '@/lib/checkout/offer-stacking';
import { PAYMENT_METHOD } from '@/lib/payment-method';
import { CartItem } from '@/types/cart';
import type { ShippingAddress } from '@/types/database';
import { headers } from 'next/headers';
import { recordOfferCodeUsage } from './offer-codes';
import { recordAdminOfferCodeUsage } from './admin-offer-codes';
import {
  recordFreeDeliveryUsage,
  resolveFreeDeliveryForCheckout,
} from './free-delivery';
import {
  createMultiProductOrder,
  createOrder,
  getOrderByTransactionUuid,
} from './orders';
import { getProductById } from './products';

interface CodOrderParams {
  productId: string;
  productName: string;
  quantity: number;
  amount: number;
  shippingFee: number;
  shippingOption: 'home' | 'branch';
  buyer_name: string;
  buyer_email: string;
  shipping_address: ShippingAddress;
  buyer_notes?: string;
  offerCode?: string | null;
}

interface MultiProductCodOrderParams {
  storeId: string;
  items: CartItem[];
  shippingFee: number;
  shippingOption: 'home' | 'branch';
  buyer_name: string;
  buyer_email: string;
  shipping_address: ShippingAddress;
  buyer_notes?: string;
  offerCode?: string | null;
}

interface MultiProductPaymentParams {
  storeId: string;
  storeName: string;
  items: CartItem[];
  shippingFee: number;
  shippingOption: 'home' | 'branch';
  buyer_name: string;
  buyer_email: string;
  shipping_address: ShippingAddress;
  buyer_notes?: string;
  offerCode?: string | null;
}

interface CodOrderResult {
  success: boolean;
  orderId?: string;
  orderCode?: string;
  error?: string;
}

interface InitiatePaymentResult {
  success: boolean;
  formHtml?: string;
  error?: string;
  transactionUuid?: string;
}

interface VerifyPaymentResult {
  success: boolean;
  data?: {
    transactionCode: string;
    amount: string;
    status: string;
    transactionUuid: string;
    metadata?: {
      seller_id: string;
      product_id: string;
      quantity: number;
      buyer_email: string;
      buyer_name: string;
      shipping_address: ShippingAddress;
      is_processed: boolean;
    };
  };
  error?: string;
}

interface CreateOrderFromPaymentResult {
  success: boolean;
  orderId?: string;
  error?: string;
}

function roundCurrency(value: number) {
  return Math.round(value * 100) / 100;
}

function amountsMatch(left: number, right: number) {
  return Math.abs(left - right) <= 0.01;
}

/**
 * Initiate eSewa payment - generates HTML form that auto-submits to eSewa
 */
export async function initiateEsewaPayment(
  params: EsewaPaymentParams & {
    offerCode?: string | null;
    // Optional overrides so the mobile app can route eSewa back to its own
    // bridge pages (/payment/app-success → /payment/app-return) instead of the
    // web's default success/failed pages.
    successUrl?: string;
    failureUrl?: string;
  }
): Promise<InitiatePaymentResult> {
  try {
    const config = getEsewaConfig();
    const transactionUuid = generateTransactionUuid();

    // Get current host from headers to preserve subdomain
    const headersList = await headers();
    const host = headersList.get('host') || 'localhost:3000';
    const protocol = host.includes('localhost') ? 'http' : 'https';
    const baseUrl = `${protocol}://${host}`;

    // Price, stock and delivery fee come from the database and the chosen
    // option, never from the request (params.amount / deliveryCharge are ignored).
    const taxAmount = 0;
    const deliveryCharge = shippingFeeFor(params.shippingOption);
    if (deliveryCharge === null) {
      return { success: false, error: 'Please choose a delivery option.' };
    }
    const quote = await quoteCheckoutLines({
      lines: [{ productId: params.productId, quantity: params.quantity }],
    });
    if (!quote.ok) {
      return { success: false, error: quote.error };
    }
    const itemsSubtotal = quote.itemsSubtotal;

    // Get product details to find seller
    const product = await getProductById({ id: params.productId });
    if (!product) {
      return {
        success: false,
        error: 'Product not found',
      };
    }

    // One item discount: a typed code (seller → Thriftverse code → promo code)
    // vs the best automatic Thriftverse offer, the bigger wins (072).
    const discountResult = await resolveCheckoutDiscount({
      sellerId: product.store_id,
      lines: [{ productId: params.productId, quantity: params.quantity }],
      itemsSubtotal,
      code: params.offerCode,
      buyerEmail: params.buyer_email,
      // Hold the Thriftverse offer for the payment window (074), keyed by
      // the transaction id the settle step will see.
      hold: { key: transactionUuid, ttlSeconds: HOLD_TTL_SECONDS.gateway },
    });

    if (!discountResult.ok) {
      return { success: false, error: discountResult.error };
    }

    const discountedItemsTotal = discountResult.result.discountedItemsTotal;

    // Free delivery, resolved server-side from the cart (no code involved).
    // eSewa is book-then-settle, so the waiver is decided HERE, at the moment
    // the buyer is quoted and charged, and snapshotted below — the campaign may
    // end or hit its cap before the gateway confirms, and the order must still
    // settle at the price that was actually paid.
    const freeDelivery = await resolveFreeDeliveryForCheckout({
      itemsSubtotal,
      shippingOption: params.shippingOption || null,
      shippingFee: deliveryCharge,
    });
    const payableDeliveryCharge =
      freeDelivery?.payableShippingFee ?? deliveryCharge;
    const deliveryDiscount = freeDelivery?.deliveryDiscountAmount ?? 0;

    const totalAmount =
      discountedItemsTotal + taxAmount + payableDeliveryCharge;

    // Store payment metadata for order creation after payment success. Seller
    // and admin codes share the offer_* snapshot columns; offer_source + the
    // dedicated admin_offer_code_id tell the settle path which system funded it.
    const supabase = createServiceRoleClient();
    const { error: metadataError } = await supabase
      .from('payment_metadata')
      .insert({
        transaction_uuid: transactionUuid,
        product_id: params.productId,
        seller_id: product.store_id,
        buyer_email: params.buyer_email,
        buyer_name: params.buyer_name,
        shipping_address: params.shipping_address,
        amount: totalAmount,
        items_subtotal: itemsSubtotal,
        discounted_items_total: discountedItemsTotal,
        quantity: params.quantity,
        shipping_option: params.shippingOption || null,
        buyer_notes: params.buyer_notes || null,
        ...paymentMetadataDiscountFields(discountResult.result),
        free_delivery_campaign_id: freeDelivery?.campaignId ?? null,
        delivery_discount_amount: deliveryDiscount || null,
      });

    if (metadataError) {
      await releasePlatformOfferHold(transactionUuid);
      console.error('Error storing payment metadata:', metadataError);
      return {
        success: false,
        error: 'Failed to initialize payment',
      };
    }

    // Create signature message
    const signatureMessage = createSignatureMessage({
      totalAmount: totalAmount.toString(),
      transactionUuid,
      productCode: config.merchantCode,
    });

    // Generate signature
    const signature = generateEsewaSignature(
      signatureMessage,
      config.secretKey
    );

    // Create HTML form that will auto-submit to eSewa
    const formHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Redirecting to eSewa...</title>
          <style>
            body {
              font-family: system-ui, -apple-system, sans-serif;
              display: flex;
              justify-content: center;
              align-items: center;
              min-height: 100vh;
              margin: 0;
              background: linear-gradient(135deg, #3B2F2F 0%, #D4A373 100%);
            }
            .loader {
              text-align: center;
              color: white;
              background: rgba(255, 255, 255, 0.1);
              padding: 3rem 4rem;
              border-radius: 1rem;
              backdrop-filter: blur(10px);
              box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
            }
            .spinner {
              border: 4px solid rgba(212, 163, 115, 0.3);
              border-radius: 50%;
              border-top: 4px solid #D4A373;
              width: 50px;
              height: 50px;
              animation: spin 1s linear infinite;
              margin: 0 auto 24px;
            }
            h2 {
              font-size: 1.5rem;
              margin-bottom: 0.5rem;
              font-weight: 600;
            }
            p {
              font-size: 1rem;
              opacity: 0.9;
              margin: 0;
            }
            @keyframes spin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          </style>
        </head>
        <body>
          <div class="loader">
            <div class="spinner"></div>
            <h2>Redirecting to eSewa Payment Gateway...</h2>
            <p>Please wait while we redirect you to complete your payment</p>
          </div>
          <form id="esewaForm" action="${config.gatewayUrl}" method="POST">
            <input type="hidden" name="amount" value="${discountedItemsTotal}" />
            <input type="hidden" name="tax_amount" value="${taxAmount}" />
            <input type="hidden" name="total_amount" value="${totalAmount}" />
            <input type="hidden" name="transaction_uuid" value="${transactionUuid}" />
            <input type="hidden" name="product_code" value="${config.merchantCode}" />
            <!-- eSewa requires total_amount == amount + tax_amount +
                 product_service_charge + product_delivery_charge, so the
                 breakdown must carry the PAYABLE fee. Sending the list fee here
                 while total_amount excludes it makes the gateway reject the
                 request. -->
            <input type="hidden" name="product_service_charge" value="${payableDeliveryCharge}" />
            <input type="hidden" name="product_delivery_charge" value="0" />
            <input type="hidden" name="success_url" value="${params.successUrl ?? `${baseUrl}/payment/success`}" />
            <input type="hidden" name="failure_url" value="${params.failureUrl ?? `${baseUrl}/payment/failed`}" />
            <input type="hidden" name="signed_field_names" value="total_amount,transaction_uuid,product_code" />
            <input type="hidden" name="signature" value="${signature}" />
          </form>
          <script>
            document.getElementById('esewaForm').submit();
          </script>
        </body>
      </html>
    `;

    return {
      success: true,
      formHtml,
      transactionUuid,
    };
  } catch (error) {
    console.error('Failed to initiate eSewa payment:', error);
    return {
      success: false,
      error:
        error instanceof Error ? error.message : 'Failed to initiate payment',
    };
  }
}

export async function verifyEsewaPayment(
  data: string,
  signature: string
): Promise<VerifyPaymentResult> {
  try {
    const config = getEsewaConfig();

    const decodedData = Buffer.from(data, 'base64').toString('utf-8');
    const paymentData = JSON.parse(decodedData);

    const isValid = verifyEsewaSignature(data, signature, config.secretKey);

    if (!isValid) {
      console.error('Payment signature verification failed');
      return {
        success: false,
        error: 'Invalid payment signature',
      };
    }

    // Retrieve payment metadata for order creation later
    const supabase = createServiceRoleClient();
    const { data: metadata, error: metadataFetchError } = await supabase
      .from('payment_metadata')
      .select('*')
      .eq('transaction_uuid', paymentData.transaction_uuid)
      .single();

    if (metadataFetchError || !metadata) {
      console.error('Error fetching payment metadata:', metadataFetchError);
      return {
        success: false,
        error: 'Payment verified but metadata not found',
      };
    }

    // Store transaction code in metadata for order creation
    await supabase
      .from('payment_metadata')
      .update({ transaction_code: paymentData.transaction_code })
      .eq('transaction_uuid', paymentData.transaction_uuid);

    console.log('Payment verified successfully!');

    return {
      success: true,
      data: {
        transactionCode: paymentData.transaction_code,
        amount: paymentData.total_amount,
        status: paymentData.status,
        transactionUuid: paymentData.transaction_uuid,
        metadata: {
          seller_id: metadata.seller_id,
          product_id: metadata.product_id,
          quantity: metadata.quantity || 1,
          buyer_email: metadata.buyer_email,
          buyer_name: metadata.buyer_name,
          shipping_address: metadata.shipping_address,
          is_processed: metadata.is_processed,
        },
      },
    };
  } catch (error) {
    console.error('Failed to verify payment:', error);
    return {
      success: false,
      error:
        error instanceof Error ? error.message : 'Payment verification failed',
    };
  }
}

/**
 * Create order from verified payment
 * This should be called after payment verification is successful
 */
export async function createOrderFromPayment(
  transactionUuid: string,
  transactionCode?: string
): Promise<CreateOrderFromPaymentResult> {
  try {
    console.log('Creating order for transaction:', transactionUuid);

    const supabase = createServiceRoleClient();

    // Fetch payment metadata
    const { data: metadata, error: metadataFetchError } = await supabase
      .from('payment_metadata')
      .select('*')
      .eq('transaction_uuid', transactionUuid)
      .single();

    if (metadataFetchError || !metadata) {
      console.error('Error fetching payment metadata:', metadataFetchError);
      return {
        success: false,
        error: 'Payment metadata not found',
      };
    }

    // Check if already processed
    if (metadata.is_processed) {
      console.log('Payment already processed, returning existing order');

      // Get the existing order
      const existingOrder = await getOrderByTransactionUuid(transactionUuid);
      if (existingOrder) {
        return {
          success: true,
          orderId: existingOrder.id,
        };
      }
    }

    // Calculate shipping fee from metadata if shipping option is stored
    let shippingFee = 0;
    if (metadata.shipping_option === 'home') {
      shippingFee = 170;
    } else if (metadata.shipping_option === 'branch') {
      shippingFee = 120;
    }

    // A free-delivery campaign that was live at BOOK time waived some or all of
    // that fee, and the buyer was charged accordingly. The campaign may since
    // have ended or hit its cap, so the snapshot — not a fresh resolve — is
    // what decides here: re-resolving would recompute the full 170/120 and every
    // amountsMatch() check below would then fail on an order that paid correctly.
    const deliveryDiscount = Number(metadata.delivery_discount_amount ?? 0) || 0;
    const freeDeliveryCampaignId = metadata.free_delivery_campaign_id ?? null;

    if (deliveryDiscount > 0) {
      if (!freeDeliveryCampaignId || deliveryDiscount > shippingFee + 0.01) {
        console.error('Invalid free-delivery snapshot in payment_metadata', {
          transactionUuid,
          free_delivery_campaign_id: freeDeliveryCampaignId,
          delivery_discount_amount: metadata.delivery_discount_amount,
          shippingFee,
        });
        return {
          success: false,
          error: 'Payment metadata is invalid. Please contact support.',
        };
      }
      // From here on `shippingFee` is what the buyer PAID, which is what every
      // total check and the order row itself are expressed in.
      shippingFee = roundCurrency(shippingFee - deliveryDiscount);
    }

    // Use passed transactionCode first, then metadata, then fallback to transactionUuid
    const finalTransactionCode =
      transactionCode || metadata.transaction_code || transactionUuid;

    const finalAmount = Number(metadata.amount ?? 0);

    if (!Number.isFinite(finalAmount) || finalAmount <= 0) {
      console.error('Invalid payment amount detected in payment_metadata', {
        transactionUuid,
        amount: metadata.amount,
      });
      return {
        success: false,
        error: 'Payment metadata is invalid. Please contact support.',
      };
    }

    const hasStoredItemsSubtotal = Number.isFinite(
      Number(metadata.items_subtotal)
    );
    const itemsSubtotal = hasStoredItemsSubtotal
      ? Number(metadata.items_subtotal)
      : roundCurrency(Math.max(finalAmount - shippingFee, 0));

    if (!Number.isFinite(itemsSubtotal) || itemsSubtotal < 0) {
      console.error('Invalid items subtotal detected in payment_metadata', {
        transactionUuid,
        items_subtotal: metadata.items_subtotal,
      });
      return {
        success: false,
        error: 'Payment metadata is invalid. Please contact support.',
      };
    }

    const rawDiscountedItemsTotal = Number(
      metadata.discounted_items_total ?? itemsSubtotal
    );

    if (
      !Number.isFinite(rawDiscountedItemsTotal) ||
      rawDiscountedItemsTotal < 0 ||
      rawDiscountedItemsTotal > itemsSubtotal + 0.01
    ) {
      console.error(
        'Invalid discounted subtotal detected in payment_metadata',
        {
          transactionUuid,
          discounted_items_total: metadata.discounted_items_total,
        }
      );
      return {
        success: false,
        error: 'Payment metadata is invalid. Please contact support.',
      };
    }

    // Validate and sanitize offer snapshot from payment initialization.
    // For online payments we intentionally use the snapshot to preserve
    // checkout amount even if the code changes/expires after booking (the buyer
    // has already paid the booked amount).
    let appliedOfferSnapshot: {
      offer_code_id: string;
      offer_code_text: string;
      offer_discount_percent: number;
      offer_discount_amount: number;
    } | null = null;

    // Admin (platform-wide) offer snapshot — funded by the platform. Marked by
    // offer_source === 'admin'; may be a fixed-amount code (null percent), so it
    // is validated on amounts, not percent.
    let appliedAdminSnapshot: {
      admin_offer_code_id: string;
      offer_code_text: string;
      offer_discount_percent: number | null;
      offer_discount_amount: number;
    } | null = null;

    if (metadata.offer_source === 'admin') {
      const hasCompleteAdminSnapshot =
        metadata.admin_offer_code_id != null &&
        metadata.offer_code_text != null &&
        metadata.offer_discount_amount != null;

      if (!hasCompleteAdminSnapshot) {
        console.error('Partial admin offer snapshot in payment_metadata', {
          transactionUuid,
        });
        return {
          success: false,
          error: 'Payment metadata is invalid. Please contact support.',
        };
      }

      const discountAmount = Number(metadata.offer_discount_amount);
      const expectedDiscountedItemsTotal = roundCurrency(
        itemsSubtotal - discountAmount
      );
      const isAdminSnapshotValid =
        Number.isFinite(discountAmount) &&
        discountAmount > 0 &&
        discountAmount <= itemsSubtotal + 0.01 &&
        amountsMatch(rawDiscountedItemsTotal, expectedDiscountedItemsTotal) &&
        amountsMatch(finalAmount, rawDiscountedItemsTotal + shippingFee);

      if (!isAdminSnapshotValid) {
        console.error('Invalid admin offer snapshot in payment_metadata', {
          transactionUuid,
          admin_offer_code_id: metadata.admin_offer_code_id,
        });
        return {
          success: false,
          error: 'Payment metadata is invalid. Please contact support.',
        };
      }

      appliedAdminSnapshot = {
        admin_offer_code_id: String(metadata.admin_offer_code_id),
        offer_code_text: String(metadata.offer_code_text),
        offer_discount_percent:
          metadata.offer_discount_percent != null
            ? Number(metadata.offer_discount_percent)
            : null,
        offer_discount_amount: discountAmount,
      };
    } else {
      const hasAnyOfferSnapshotField =
        metadata.offer_code_id != null ||
        metadata.offer_code_text != null ||
        metadata.offer_discount_percent != null ||
        metadata.offer_discount_amount != null;

      const hasCompleteOfferSnapshot =
        metadata.offer_code_id != null &&
        metadata.offer_code_text != null &&
        metadata.offer_discount_percent != null &&
        metadata.offer_discount_amount != null;

      if (hasCompleteOfferSnapshot) {
        const discountPercent = Number(metadata.offer_discount_percent);
        const discountAmount = Number(metadata.offer_discount_amount);
        const expectedDiscountAmount = roundCurrency(
          itemsSubtotal * (discountPercent / 100)
        );
        const expectedDiscountedItemsTotal = roundCurrency(
          itemsSubtotal - expectedDiscountAmount
        );
        const isOfferSnapshotValid =
          Number.isFinite(discountPercent) &&
          discountPercent > 0 &&
          discountPercent <= 90 &&
          Number.isFinite(discountAmount) &&
          discountAmount >= 0 &&
          amountsMatch(discountAmount, expectedDiscountAmount) &&
          amountsMatch(rawDiscountedItemsTotal, expectedDiscountedItemsTotal) &&
          amountsMatch(finalAmount, rawDiscountedItemsTotal + shippingFee);

        if (isOfferSnapshotValid) {
          appliedOfferSnapshot = {
            offer_code_id: String(metadata.offer_code_id),
            offer_code_text: String(metadata.offer_code_text),
            offer_discount_percent: discountPercent,
            offer_discount_amount: discountAmount,
          };
        } else {
          console.error('Invalid offer snapshot detected in payment_metadata', {
            transactionUuid,
            offer_code_id: metadata.offer_code_id,
          });
          return {
            success: false,
            error: 'Payment metadata is invalid. Please contact support.',
          };
        }
      } else if (hasAnyOfferSnapshotField) {
        console.error('Partial offer snapshot detected in payment_metadata', {
          transactionUuid,
        });
        return {
          success: false,
          error: 'Payment metadata is invalid. Please contact support.',
        };
      } else if (
        !amountsMatch(finalAmount, rawDiscountedItemsTotal + shippingFee)
      ) {
        console.error('Non-offer payment totals are inconsistent', {
          transactionUuid,
          finalAmount,
          rawDiscountedItemsTotal,
          shippingFee,
        });
        return {
          success: false,
          error: 'Payment metadata is invalid. Please contact support.',
        };
      }
    }

    // Thriftverse offer snapshot (072) — platform-funded, never alongside a
    // code or an accepted offer price. As with the codes, the booked snapshot
    // decides: the offer may have ended or run out since, but the buyer paid.
    let appliedPlatformSnapshot: {
      platform_offer_id: string;
      discount: number;
      lineDiscounts: Map<string, number>;
    } | null = null;

    if (metadata.platform_offer_id != null) {
      const checked = checkPlatformOfferSnapshot({
        discount: metadata.platform_offer_discount,
        lines: metadata.platform_offer_lines,
        itemsSubtotal,
        discountedItemsTotal: rawDiscountedItemsTotal,
      });
      if (
        !checked ||
        appliedOfferSnapshot ||
        appliedAdminSnapshot ||
        metadata.price_offer_id ||
        !amountsMatch(finalAmount, rawDiscountedItemsTotal + shippingFee)
      ) {
        console.error('Invalid Thriftverse offer snapshot in payment_metadata', {
          transactionUuid,
          platform_offer_id: metadata.platform_offer_id,
        });
        return {
          success: false,
          error: 'Payment metadata is invalid. Please contact support.',
        };
      }
      appliedPlatformSnapshot = {
        platform_offer_id: String(metadata.platform_offer_id),
        discount: checked.discount,
        lineDiscounts: lineDiscountMap(checked.lines),
      };
    }

    const discountedItemsTotal =
      appliedOfferSnapshot || appliedAdminSnapshot || appliedPlatformSnapshot
        ? rawDiscountedItemsTotal
        : itemsSubtotal;

    // Check if this is a multi-product order (cart_items exists)
    let orderResult;

    if (metadata.cart_items && Array.isArray(metadata.cart_items)) {
      // Multi-product order
      console.log('Creating multi-product order from payment');

      orderResult = await createMultiProductOrder({
        platform_offer_hold_key: transactionUuid,
        seller_id: metadata.seller_id,
        items: appliedPlatformSnapshot
          ? metadata.cart_items.map((item: { product_id: string }) => ({
              ...item,
              discount_amount:
                appliedPlatformSnapshot?.lineDiscounts.get(item.product_id) ?? 0,
            }))
          : metadata.cart_items,
        buyer_email: metadata.buyer_email,
        buyer_name: metadata.buyer_name,
        shipping_address: metadata.shipping_address,
        transaction_code: finalTransactionCode,
        transaction_uuid: transactionUuid,
        total_amount: parseFloat(metadata.amount),
        items_subtotal: itemsSubtotal,
        discounted_items_total: discountedItemsTotal,
        shipping_fee: shippingFee,
        shipping_option: metadata.shipping_option || null,
        payment_method: metadata.payment_method || 'eSewa',
        buyer_notes: metadata.buyer_notes || null,
        offer_code_id: appliedOfferSnapshot?.offer_code_id ?? null,
        offer_code_text:
          appliedAdminSnapshot?.offer_code_text ??
          appliedOfferSnapshot?.offer_code_text ??
          null,
        offer_discount_percent:
          appliedAdminSnapshot?.offer_discount_percent ??
          appliedOfferSnapshot?.offer_discount_percent ??
          null,
        offer_discount_amount:
          appliedAdminSnapshot?.offer_discount_amount ??
          appliedOfferSnapshot?.offer_discount_amount ??
          null,
        offer_source: appliedAdminSnapshot
          ? 'admin'
          : appliedOfferSnapshot
            ? 'seller'
            : null,
        admin_offer_code_id: appliedAdminSnapshot?.admin_offer_code_id ?? null,
        free_delivery_campaign_id: freeDeliveryCampaignId,
        delivery_discount_amount: deliveryDiscount || null,
        platform_offer_id: appliedPlatformSnapshot?.platform_offer_id ?? null,
        platform_offer_discount: appliedPlatformSnapshot?.discount ?? null,
      });
    } else {
      // Single product order (legacy flow)
      console.log('Creating single-product order from payment');

      orderResult = await createOrder({
        platform_offer_hold_key: transactionUuid,
        seller_id: metadata.seller_id,
        product_id: metadata.product_id,
        quantity: metadata.quantity || 1,
        buyer_email: metadata.buyer_email,
        buyer_name: metadata.buyer_name,
        shipping_address: metadata.shipping_address,
        transaction_code: finalTransactionCode,
        transaction_uuid: transactionUuid,
        amount: parseFloat(metadata.amount),
        items_subtotal: itemsSubtotal,
        discounted_items_total: discountedItemsTotal,
        shipping_fee: shippingFee,
        shipping_option: metadata.shipping_option || null,
        payment_method: metadata.payment_method || 'eSewa',
        buyer_notes: metadata.buyer_notes || null,
        offer_code_id: appliedOfferSnapshot?.offer_code_id ?? null,
        offer_code_text:
          appliedAdminSnapshot?.offer_code_text ??
          appliedOfferSnapshot?.offer_code_text ??
          null,
        offer_discount_percent:
          appliedAdminSnapshot?.offer_discount_percent ??
          appliedOfferSnapshot?.offer_discount_percent ??
          null,
        offer_discount_amount:
          appliedAdminSnapshot?.offer_discount_amount ??
          appliedOfferSnapshot?.offer_discount_amount ??
          null,
        offer_source: appliedAdminSnapshot
          ? 'admin'
          : appliedOfferSnapshot
            ? 'seller'
            : null,
        admin_offer_code_id: appliedAdminSnapshot?.admin_offer_code_id ?? null,
        free_delivery_campaign_id: freeDeliveryCampaignId,
        delivery_discount_amount: deliveryDiscount || null,
        // Make an offer (mobile migration 068): the app booked this payment at
        // an accepted offer price, so items_subtotal above IS that price (no
        // code discount; the book route refuses one). createOrder links the
        // offer and marks it used, and never fails the paid order over it.
        price_offer_id: metadata.price_offer_id ?? null,
        // Thriftverse offer (072): createOrder records its use once the order
        // exists (idempotent per order).
        platform_offer_id: appliedPlatformSnapshot?.platform_offer_id ?? null,
        platform_offer_discount: appliedPlatformSnapshot?.discount ?? null,
      });
    }

    if (!orderResult.success) {
      console.error('Failed to create order:', orderResult.error);
      return {
        success: false,
        error: orderResult.error || 'Failed to create order',
      };
    }

    if (orderResult.order && appliedAdminSnapshot) {
      // Idempotent per order + bumps the usage cap exactly once (soft cap at
      // settle — see record_admin_offer_code_usage / migration 034).
      const usageResult = await recordAdminOfferCodeUsage({
        adminOfferCodeId: appliedAdminSnapshot.admin_offer_code_id,
        orderId: orderResult.order.id,
        clientEmail: metadata.buyer_email,
        itemsSubtotal,
        discountAmount: appliedAdminSnapshot.offer_discount_amount,
        discountedItemsTotal,
        finalAmount,
      });

      if (!usageResult.success) {
        console.error(
          'Failed to persist admin offer code usage:',
          usageResult.error
        );
      }
    } else if (orderResult.order && appliedOfferSnapshot) {
      const usageResult = await recordOfferCodeUsage({
        offerCodeId: appliedOfferSnapshot.offer_code_id,
        ownerUserId: metadata.seller_id,
        clientEmail: metadata.buyer_email,
        orderId: orderResult.order.id,
        itemsSubtotal,
        discountPercent: appliedOfferSnapshot.offer_discount_percent,
        discountAmount: appliedOfferSnapshot.offer_discount_amount,
        discountedItemsTotal,
        finalAmount,
        metadata: {
          payment_method: metadata.payment_method || 'eSewa',
          shipping_option: metadata.shipping_option || null,
        },
      });

      if (!usageResult.success) {
        console.error('Failed to persist offer code usage:', usageResult.error);
      }
    }

    // Free-delivery usage is recorded separately from the offer-code branches
    // above, not as another `else if`: a campaign discounts SHIPPING while a
    // code discounts ITEMS, so one order can legitimately consume both. The RPC
    // is idempotent per order, which matters here because eSewa status polling
    // can drive this path more than once for the same transaction.
    if (orderResult.order && freeDeliveryCampaignId && deliveryDiscount > 0) {
      const deliveryUsage = await recordFreeDeliveryUsage({
        campaignId: freeDeliveryCampaignId,
        orderId: orderResult.order.id,
        clientEmail: metadata.buyer_email,
        itemsSubtotal,
        shippingOption: metadata.shipping_option || null,
        deliveryDiscountAmount: deliveryDiscount,
        finalAmount,
      });

      if (!deliveryUsage.success) {
        console.error(
          'Failed to persist free delivery usage:',
          deliveryUsage.error
        );
      }
    }

    // Mark metadata as processed
    await supabase
      .from('payment_metadata')
      .update({ is_processed: true })
      .eq('transaction_uuid', transactionUuid);

    console.log('Order created successfully:', orderResult.order?.id);

    // Determine if this is a newly created order or an existing one
    // If order was just created, send emails. If it already existed, skip emails.
    const isNewOrder = !metadata.is_processed;

    // Send confirmation emails only for new orders
    if (isNewOrder) {
      try {
        // Get seller details from profiles
        const { data: seller } = await supabase
          .from('profiles')
          .select('name, store_username, currency')
          .eq('id', metadata.seller_id)
          .single();

        // Get seller email from auth.users
        const { data: authUser } = await supabase.auth.admin.getUserById(
          metadata.seller_id
        );

        const sellerEmail = authUser?.user?.email;

        if (seller && sellerEmail && orderResult.order) {
          let itemName: string;

          // Determine item name based on order type
          if (metadata.cart_items && Array.isArray(metadata.cart_items)) {
            // Multi-product order
            const itemsCount = metadata.cart_items.length;
            const firstItemName =
              metadata.cart_items[0]?.product_name || 'Product';
            itemName =
              itemsCount > 1
                ? `${firstItemName} and ${itemsCount - 1} more item${itemsCount > 2 ? 's' : ''}`
                : firstItemName;
          } else {
            // Single product order - get product details
            const product = await getProductById({ id: metadata.product_id });
            itemName = product?.title || 'Product';
          }

          await sendOrderEmails({
            buyer: {
              email: metadata.buyer_email,
              name: metadata.buyer_name,
            },
            seller: {
              email: sellerEmail,
              name: seller.name || seller.store_username || 'Seller',
            },
            order: {
              id: orderResult.order.id,
              orderCode: orderResult.order.order_code || orderResult.order.id,
              date: new Date().toLocaleDateString(),
              total: metadata.amount,
              itemName,
              storeName:
                seller.store_username || seller.name || 'Thriftverse Store',
              currency: seller.currency || 'NPR',
              shippingFee: shippingFee,
              // Pass order items for multi-product orders
              orderItems:
                metadata.cart_items && Array.isArray(metadata.cart_items)
                  ? metadata.cart_items.map(
                      (item: {
                        product_name?: string;
                        quantity?: number;
                        price?: number;
                      }) => ({
                        productName: item.product_name,
                        quantity: item.quantity,
                        price: item.price,
                      })
                    )
                  : undefined,
            },
          });
          console.log('Order confirmation emails sent successfully');
        } else {
          console.error('Could not send emails - missing required data', {
            hasSeller: !!seller,
            hasSellerEmail: !!sellerEmail,
          });
        }
      } catch (emailError) {
        console.error('Failed to send order confirmation emails:', emailError);
        // Don't fail the order creation if email sending fails
      }
    } else {
      console.log('Skipping email sending - order already existed');
    }

    return {
      success: true,
      orderId: orderResult.order?.id,
    };
  } catch (error) {
    console.error('Failed to create order from payment:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create order',
    };
  }
}

/**
 * Create COD (Cash on Delivery) order without payment gateway
 */
export async function createCodOrder(
  params: CodOrderParams
): Promise<CodOrderResult> {
  try {
    // Price, stock and delivery fee come from the database and the chosen
    // option, never from the request (params.amount / shippingFee are ignored).
    const listShippingFee = shippingFeeFor(params.shippingOption);
    if (listShippingFee === null) {
      return { success: false, error: 'Please choose a delivery option.' };
    }
    const quote = await quoteCheckoutLines({
      lines: [{ productId: params.productId, quantity: params.quantity }],
    });
    if (!quote.ok) {
      return { success: false, error: quote.error };
    }
    const itemsSubtotal = quote.itemsSubtotal;

    // Get product details to find seller
    const product = await getProductById({ id: params.productId });
    if (!product) {
      return {
        success: false,
        error: 'Product not found',
      };
    }

    // One item discount: a typed code (seller → Thriftverse code → promo code)
    // vs the best automatic Thriftverse offer, the bigger wins (072).
    // Holds the Thriftverse offer until the order exists (074), so two
    // buyers can't both take its last use.
    const holdKey = crypto.randomUUID();
    const discountResult = await resolveCheckoutDiscount({
      sellerId: product.store_id,
      lines: [{ productId: params.productId, quantity: params.quantity }],
      itemsSubtotal,
      code: params.offerCode,
      buyerEmail: params.buyer_email,
      hold: { key: holdKey, ttlSeconds: HOLD_TTL_SECONDS.cod },
    });

    if (!discountResult.ok) {
      return { success: false, error: discountResult.error };
    }

    const discountedItemsTotal = discountResult.result.discountedItemsTotal;

    // Free delivery is code-less and platform-funded, so it is resolved from
    // the cart rather than from anything the buyer typed — and independently of
    // the offer code above, since a code discounts ITEMS and a campaign
    // discounts SHIPPING. Resolved here on the server, never trusted from the
    // client: the browser sends the full list fee and we decide what is payable.
    const freeDelivery = await resolveFreeDeliveryForCheckout({
      itemsSubtotal,
      shippingOption: params.shippingOption,
      shippingFee: listShippingFee,
    });
    const payableShippingFee =
      freeDelivery?.payableShippingFee ?? listShippingFee;
    const deliveryDiscount = freeDelivery?.deliveryDiscountAmount ?? 0;

    const totalAmount = discountedItemsTotal + payableShippingFee;

    // Create order directly (no transaction code/uuid needed for COD)
    const orderResult = await createOrder({
      platform_offer_hold_key: holdKey,
      product_id: params.productId,
      seller_id: product.store_id,
      buyer_name: params.buyer_name,
      buyer_email: params.buyer_email,
      shipping_address: params.shipping_address,
      amount: totalAmount,
      items_subtotal: itemsSubtotal,
      discounted_items_total: discountedItemsTotal,
      // What the BUYER pays, so 0 under a campaign; the waived amount is booked
      // separately as the platform's subsidy.
      shipping_fee: payableShippingFee,
      shipping_option: params.shippingOption,
      quantity: params.quantity,
      payment_method: PAYMENT_METHOD.COD,
      status: 'pending',
      buyer_notes: params.buyer_notes,
      // Seller code, promo code (platform-funded) or Thriftverse offer
      // (platform-funded; createOrder records its use).
      ...orderDiscountFields(discountResult.result),
      free_delivery_campaign_id: freeDelivery?.campaignId ?? null,
      delivery_discount_amount: deliveryDiscount || null,
    });

    if (!orderResult.success || !orderResult.order) {
      await releasePlatformOfferHold(holdKey);
      return {
        success: false,
        error: orderResult.error || 'Failed to create COD order',
      };
    }

    // Seller code → offer_code_usages; promo code → record_admin_offer_code_usage.
    await recordCodeUsageForOrder({
      result: discountResult.result,
      orderId: orderResult.order.id,
      sellerId: product.store_id,
      buyerEmail: params.buyer_email,
      itemsSubtotal,
      finalAmount: totalAmount,
      metadata: {
        payment_method: PAYMENT_METHOD.COD,
        shipping_option: params.shippingOption,
      },
    });

    // Burn a campaign slot. Independent of the offer-code block above — an
    // order can use both — and idempotent per order inside the RPC. A failure
    // here is logged rather than surfaced: the order is already placed at the
    // quoted price, and unwinding it over a bookkeeping write would be worse
    // for the buyer than a usage row we reconcile later.
    if (orderResult.order && freeDelivery) {
      const deliveryUsage = await recordFreeDeliveryUsage({
        campaignId: freeDelivery.campaignId,
        orderId: orderResult.order.id,
        clientEmail: params.buyer_email,
        itemsSubtotal,
        shippingOption: params.shippingOption,
        deliveryDiscountAmount: freeDelivery.deliveryDiscountAmount,
        finalAmount: totalAmount,
      });

      if (!deliveryUsage.success) {
        console.error(
          'Failed to record COD free-delivery usage:',
          deliveryUsage.error
        );
      }
    }

    // Send confirmation emails
    try {
      const supabase = createServiceRoleClient();
      const { data: seller } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', product.store_id)
        .single();

      const { data: authUser } = await supabase.auth.admin.getUserById(
        product.store_id
      );
      const sellerEmail = authUser?.user?.email;

      if (product && seller && sellerEmail) {
        await sendOrderEmails({
          buyer: {
            email: params.buyer_email,
            name: params.buyer_name,
          },
          seller: {
            email: sellerEmail,
            name: seller.name || seller.store_username || 'Seller',
          },
          order: {
            id: orderResult.order.id,
            orderCode: orderResult.order.order_code || orderResult.order.id,
            date: new Date().toLocaleDateString(),
            total: totalAmount,
            itemName: product.title,
            storeName:
              seller.store_username || seller.name || 'Thriftverse Store',
            currency: seller.currency || 'NPR',
            // The receipt must show what was charged, not the list fee.
            shippingFee: payableShippingFee,
          },
        });
        console.log('COD order confirmation emails sent successfully');
      }
    } catch (emailError) {
      console.error(
        'Failed to send COD order confirmation emails:',
        emailError
      );
      // Don't fail the order creation if email sending fails
    }

    return {
      success: true,
      orderId: orderResult.order.id,
      orderCode: orderResult.order.order_code || orderResult.order.id,
    };
  } catch (error) {
    console.error('Failed to create COD order:', error);
    return {
      success: false,
      error:
        error instanceof Error ? error.message : 'Failed to create COD order',
    };
  }
}

/**
 * Create multi-product COD order
 */
export async function createMultiProductCodOrder(
  params: MultiProductCodOrderParams
): Promise<CodOrderResult> {
  try {
    // Prices, stock and the delivery fee come from the database and the chosen
    // option, never from the request (CartItem.price / shippingFee are ignored).
    const listShippingFee = shippingFeeFor(params.shippingOption);
    if (listShippingFee === null) {
      return { success: false, error: 'Please choose a delivery option.' };
    }
    const quote = await quoteCheckoutLines({
      lines: params.items.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
      })),
      sellerId: params.storeId,
    });
    if (!quote.ok) {
      return { success: false, error: quote.error };
    }
    const items = quote.lines;
    const itemsTotal = quote.itemsSubtotal;
    // One item discount for the whole order (072 stacking rule).
    // Holds the Thriftverse offer until the order exists (074), so two
    // buyers can't both take its last use.
    const holdKey = crypto.randomUUID();
    const discountResult = await resolveCheckoutDiscount({
      sellerId: params.storeId,
      lines: items,
      itemsSubtotal: itemsTotal,
      code: params.offerCode,
      buyerEmail: params.buyer_email,
      hold: { key: holdKey, ttlSeconds: HOLD_TTL_SECONDS.cod },
    });

    if (!discountResult.ok) {
      return { success: false, error: discountResult.error };
    }

    const discountedItemsTotal = discountResult.result.discountedItemsTotal;
    const lineDiscounts = lineDiscountMap(
      appliedPlatformOffer(discountResult.result)?.lines
    );

    // Free delivery is per-ORDER, not per-item, so a multi-item cart resolves it
    // exactly like a single-product one — one delivery, one waiver.
    const freeDelivery = await resolveFreeDeliveryForCheckout({
      itemsSubtotal: itemsTotal,
      shippingOption: params.shippingOption,
      shippingFee: listShippingFee,
    });
    const payableShippingFee =
      freeDelivery?.payableShippingFee ?? listShippingFee;
    const deliveryDiscount = freeDelivery?.deliveryDiscountAmount ?? 0;

    const totalAmount = discountedItemsTotal + payableShippingFee;

    // Prepare order items
    const orderItems = items.map((item) => ({
      product_id: item.productId,
      product_name: item.productName,
      quantity: item.quantity,
      price: item.price,
      cover_image: item.coverImage || null,
      discount_amount: lineDiscounts.get(item.productId) ?? 0,
    }));

    // Create multi-product order
    const orderResult = await createMultiProductOrder({
      platform_offer_hold_key: holdKey,
      seller_id: params.storeId,
      items: orderItems,
      buyer_name: params.buyer_name,
      buyer_email: params.buyer_email,
      shipping_address: params.shipping_address,
      total_amount: totalAmount,
      items_subtotal: itemsTotal,
      discounted_items_total: discountedItemsTotal,
      shipping_fee: payableShippingFee,
      shipping_option: params.shippingOption,
      payment_method: PAYMENT_METHOD.COD,
      status: 'pending',
      buyer_notes: params.buyer_notes,
      ...orderDiscountFields(discountResult.result),
      free_delivery_campaign_id: freeDelivery?.campaignId ?? null,
      delivery_discount_amount: deliveryDiscount || null,
    });

    if (!orderResult.success || !orderResult.order) {
      await releasePlatformOfferHold(holdKey);
      return {
        success: false,
        error: orderResult.error || 'Failed to create COD order',
      };
    }

    // Seller code → offer_code_usages; promo code → record_admin_offer_code_usage.
    await recordCodeUsageForOrder({
      result: discountResult.result,
      orderId: orderResult.order.id,
      sellerId: params.storeId,
      buyerEmail: params.buyer_email,
      itemsSubtotal: itemsTotal,
      finalAmount: totalAmount,
      metadata: {
        payment_method: PAYMENT_METHOD.COD,
        shipping_option: params.shippingOption,
        items_count: items.length,
      },
    });

    // Separate from the offer-code block: an order can consume both a code and
    // a campaign slot. Logged rather than surfaced — the order is already placed.
    if (orderResult.order && freeDelivery) {
      const deliveryUsage = await recordFreeDeliveryUsage({
        campaignId: freeDelivery.campaignId,
        orderId: orderResult.order.id,
        clientEmail: params.buyer_email,
        itemsSubtotal: itemsTotal,
        shippingOption: params.shippingOption,
        deliveryDiscountAmount: freeDelivery.deliveryDiscountAmount,
        finalAmount: totalAmount,
      });

      if (!deliveryUsage.success) {
        console.error(
          'Failed to record multi-product COD free-delivery usage:',
          deliveryUsage.error
        );
      }
    }

    // Send confirmation emails
    try {
      const supabase = createServiceRoleClient();
      const { data: seller } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', params.storeId)
        .single();

      const { data: authUser } = await supabase.auth.admin.getUserById(
        params.storeId
      );
      const sellerEmail = authUser?.user?.email;

      if (seller && sellerEmail) {
        const itemsCount = items.length;
        const firstItemName = items[0].productName;
        const itemName =
          itemsCount > 1
            ? `${firstItemName} and ${itemsCount - 1} more item${itemsCount > 2 ? 's' : ''}`
            : firstItemName;

        await sendOrderEmails({
          buyer: {
            email: params.buyer_email,
            name: params.buyer_name,
          },
          seller: {
            email: sellerEmail,
            name: seller.name || seller.store_username || 'Seller',
          },
          order: {
            id: orderResult.order.id,
            orderCode: orderResult.order.order_code || orderResult.order.id,
            date: new Date().toLocaleDateString(),
            total: totalAmount,
            itemName,
            storeName:
              seller.store_username || seller.name || 'Thriftverse Store',
            currency: seller.currency || 'NPR',
            // What was charged, not the list fee.
            shippingFee: payableShippingFee,
            orderItems: items.map((item) => ({
              productName: item.productName,
              quantity: item.quantity,
              price: item.price,
            })),
          },
        });
        console.log(
          'Multi-product COD order confirmation emails sent successfully'
        );
      }
    } catch (emailError) {
      console.error(
        'Failed to send COD order confirmation emails:',
        emailError
      );
    }

    return {
      success: true,
      orderId: orderResult.order.id,
      orderCode: orderResult.order.order_code || orderResult.order.id,
    };
  } catch (error) {
    console.error('Failed to create multi-product COD order:', error);
    return {
      success: false,
      error:
        error instanceof Error ? error.message : 'Failed to create COD order',
    };
  }
}

/**
 * Initiate eSewa payment for multi-product orders
 */
export async function initiateMultiProductEsewaPayment(
  params: MultiProductPaymentParams
): Promise<InitiatePaymentResult> {
  try {
    const config = getEsewaConfig();
    const transactionUuid = generateTransactionUuid();

    // Get current host from headers
    const headersList = await headers();
    const host = headersList.get('host') || 'localhost:3000';
    const protocol = host.includes('localhost') ? 'http' : 'https';
    const baseUrl = `${protocol}://${host}`;

    // Prices, stock and the delivery fee come from the database and the chosen
    // option, never from the request (CartItem.price / shippingFee are ignored).
    const listShippingFee = shippingFeeFor(params.shippingOption);
    if (listShippingFee === null) {
      return { success: false, error: 'Please choose a delivery option.' };
    }
    const quote = await quoteCheckoutLines({
      lines: params.items.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
      })),
      sellerId: params.storeId,
    });
    if (!quote.ok) {
      return { success: false, error: quote.error };
    }
    const items = quote.lines;
    const itemsTotal = quote.itemsSubtotal;
    // One item discount for the whole order (072 stacking rule), snapshotted
    // below so the settle step charges exactly what was booked.
    const discountResult = await resolveCheckoutDiscount({
      sellerId: params.storeId,
      lines: items,
      itemsSubtotal: itemsTotal,
      code: params.offerCode,
      buyerEmail: params.buyer_email,
      // Hold the Thriftverse offer for the payment window (074), keyed by
      // the transaction id the settle step will see.
      hold: { key: transactionUuid, ttlSeconds: HOLD_TTL_SECONDS.gateway },
    });

    if (!discountResult.ok) {
      return { success: false, error: discountResult.error };
    }

    const discountedItemsTotal = discountResult.result.discountedItemsTotal;

    // Free delivery: one waiver per ORDER regardless of item count, resolved
    // server-side and snapshotted into payment_metadata so the settle path
    // honours the price the buyer was actually charged.
    const freeDelivery = await resolveFreeDeliveryForCheckout({
      itemsSubtotal: itemsTotal,
      shippingOption: params.shippingOption,
      shippingFee: listShippingFee,
    });
    const payableShippingFee =
      freeDelivery?.payableShippingFee ?? listShippingFee;
    const deliveryDiscount = freeDelivery?.deliveryDiscountAmount ?? 0;

    const totalAmount = discountedItemsTotal + payableShippingFee;

    // Prepare cart items for storage (convert CartItem to storable format)
    const cartItemsForStorage = items.map((item) => ({
      product_id: item.productId,
      product_name: item.productName,
      quantity: item.quantity,
      price: item.price,
      cover_image: item.coverImage || null,
    }));

    // Store payment metadata with cart items
    const supabase = createServiceRoleClient();
    const { error: metadataError } = await supabase
      .from('payment_metadata')
      .insert({
        transaction_uuid: transactionUuid,
        product_id: null, // NULL for multi-product orders
        seller_id: params.storeId,
        buyer_email: params.buyer_email,
        buyer_name: params.buyer_name,
        shipping_address: params.shipping_address,
        amount: totalAmount,
        items_subtotal: itemsTotal,
        discounted_items_total: discountedItemsTotal,
        quantity: items.reduce((sum, item) => sum + item.quantity, 0),
        shipping_option: params.shippingOption,
        buyer_notes: params.buyer_notes || null,
        cart_items: cartItemsForStorage, // Store cart items as JSONB
        ...paymentMetadataDiscountFields(discountResult.result),
        free_delivery_campaign_id: freeDelivery?.campaignId ?? null,
        delivery_discount_amount: deliveryDiscount || null,
      });

    if (metadataError) {
      await releasePlatformOfferHold(transactionUuid);
      console.error('Error storing payment metadata:', metadataError);
      return {
        success: false,
        error: 'Failed to initialize payment',
      };
    }

    // Create signature message
    const signatureMessage = createSignatureMessage({
      totalAmount: totalAmount.toString(),
      transactionUuid,
      productCode: config.merchantCode,
    });

    // Generate signature
    const signature = generateEsewaSignature(
      signatureMessage,
      config.secretKey
    );

    // Create HTML form that will auto-submit to eSewa
    const formHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Redirecting to eSewa...</title>
          <style>
            body {
              font-family: system-ui, -apple-system, sans-serif;
              display: flex;
              justify-content: center;
              align-items: center;
              min-height: 100vh;
              margin: 0;
              background: linear-gradient(135deg, #3B2F2F 0%, #D4A373 100%);
            }
            .loader {
              text-align: center;
              color: white;
              background: rgba(255, 255, 255, 0.1);
              padding: 3rem 4rem;
              border-radius: 1rem;
              backdrop-filter: blur(10px);
              box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
            }
            .spinner {
              border: 4px solid rgba(212, 163, 115, 0.3);
              border-radius: 50%;
              border-top: 4px solid #D4A373;
              width: 50px;
              height: 50px;
              animation: spin 1s linear infinite;
              margin: 0 auto 24px;
            }
            h2 {
              font-size: 1.5rem;
              margin-bottom: 0.5rem;
              font-weight: 600;
            }
            p {
              font-size: 1rem;
              opacity: 0.9;
              margin: 0;
            }
            @keyframes spin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          </style>
        </head>
        <body>
          <div class="loader">
            <div class="spinner"></div>
            <h2>Redirecting to eSewa Payment Gateway...</h2>
            <p>Please wait while we redirect you to complete your payment</p>
          </div>
          <form id="esewaForm" action="${config.gatewayUrl}" method="POST">
            <input type="hidden" name="amount" value="${discountedItemsTotal}" />
            <input type="hidden" name="tax_amount" value="0" />
            <input type="hidden" name="total_amount" value="${totalAmount}" />
            <input type="hidden" name="transaction_uuid" value="${transactionUuid}" />
            <input type="hidden" name="product_code" value="${config.merchantCode}" />
            <!-- Must be the PAYABLE fee: eSewa checks that total_amount
                 equals amount + tax + service charge + delivery charge. -->
            <input type="hidden" name="product_service_charge" value="${payableShippingFee}" />
            <input type="hidden" name="product_delivery_charge" value="0" />
            <input type="hidden" name="success_url" value="${baseUrl}/payment/success" />
            <input type="hidden" name="failure_url" value="${baseUrl}/payment/failed" />
            <input type="hidden" name="signed_field_names" value="total_amount,transaction_uuid,product_code" />
            <input type="hidden" name="signature" value="${signature}" />
          </form>
          <script>
            document.getElementById('esewaForm').submit();
          </script>
        </body>
      </html>
    `;

    return {
      success: true,
      formHtml,
      transactionUuid,
    };
  } catch (error) {
    console.error('Failed to initiate multi-product eSewa payment:', error);
    return {
      success: false,
      error:
        error instanceof Error ? error.message : 'Failed to initiate payment',
    };
  }
}

/**
 * Initiate FonePay payment for multi-product orders
 */
export async function initiateMultiProductFonepayPayment(
  params: MultiProductPaymentParams
): Promise<InitiatePaymentResult> {
  try {
    const config = getFonepayConfig();
    const paymentReferenceNumber = generatePaymentReferenceNumber();

    // Get current host from headers
    const headersList = await headers();
    const host = headersList.get('host') || 'localhost:3000';
    const protocol = host.includes('localhost') ? 'http' : 'https';
    const baseUrl = `${protocol}://${host}`;

    // Prices, stock and the delivery fee come from the database and the chosen
    // option, never from the request (CartItem.price / shippingFee are ignored).
    const listShippingFee = shippingFeeFor(params.shippingOption);
    if (listShippingFee === null) {
      return { success: false, error: 'Please choose a delivery option.' };
    }
    const quote = await quoteCheckoutLines({
      lines: params.items.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
      })),
      sellerId: params.storeId,
    });
    if (!quote.ok) {
      return { success: false, error: quote.error };
    }
    const items = quote.lines;
    const itemsTotal = quote.itemsSubtotal;
    // One item discount for the whole order (072 stacking rule), snapshotted
    // below so the settle step charges exactly what was booked.
    const discountResult = await resolveCheckoutDiscount({
      sellerId: params.storeId,
      lines: items,
      itemsSubtotal: itemsTotal,
      code: params.offerCode,
      buyerEmail: params.buyer_email,
      // Hold the Thriftverse offer for the payment window (074), keyed by
      // the transaction id the settle step will see.
      hold: { key: paymentReferenceNumber, ttlSeconds: HOLD_TTL_SECONDS.gateway },
    });

    if (!discountResult.ok) {
      return { success: false, error: discountResult.error };
    }

    const discountedItemsTotal = discountResult.result.discountedItemsTotal;

    // Free delivery: one waiver per ORDER regardless of item count, resolved
    // server-side and snapshotted into payment_metadata so the settle path
    // honours the price the buyer was actually charged.
    const freeDelivery = await resolveFreeDeliveryForCheckout({
      itemsSubtotal: itemsTotal,
      shippingOption: params.shippingOption,
      shippingFee: listShippingFee,
    });
    const payableShippingFee =
      freeDelivery?.payableShippingFee ?? listShippingFee;
    const deliveryDiscount = freeDelivery?.deliveryDiscountAmount ?? 0;

    const totalAmount = discountedItemsTotal + payableShippingFee;

    // Prepare cart items for storage
    const cartItemsForStorage = items.map((item) => ({
      product_id: item.productId,
      product_name: item.productName,
      quantity: item.quantity,
      price: item.price,
      cover_image: item.coverImage || null,
    }));

    // Store payment metadata
    const supabase = createServiceRoleClient();
    const { error: metadataError } = await supabase
      .from('payment_metadata')
      .insert({
        transaction_uuid: paymentReferenceNumber,
        product_id: null, // NULL for multi-product orders
        seller_id: params.storeId,
        buyer_email: params.buyer_email,
        buyer_name: params.buyer_name,
        shipping_address: params.shipping_address,
        amount: totalAmount,
        items_subtotal: itemsTotal,
        discounted_items_total: discountedItemsTotal,
        quantity: items.reduce((sum, item) => sum + item.quantity, 0),
        payment_method: 'FonePay',
        shipping_option: params.shippingOption,
        buyer_notes: params.buyer_notes || null,
        cart_items: cartItemsForStorage,
        ...paymentMetadataDiscountFields(discountResult.result),
        free_delivery_campaign_id: freeDelivery?.campaignId ?? null,
        delivery_discount_amount: deliveryDiscount || null,
      });

    if (metadataError) {
      await releasePlatformOfferHold(paymentReferenceNumber);
      console.error('Error storing payment metadata:', metadataError);
      return {
        success: false,
        error: 'Failed to initialize payment',
      };
    }

    // FonePay parameters
    const amount = totalAmount.toFixed(2);
    const currency = 'NPR';
    const paymentMode = 'P';
    const date = getFonepayDate();
    const returnUrl = `${baseUrl}/payment/success`;
    const itemsCount = items.length;
    const r1 =
      itemsCount > 1
        ? `${params.storeName} - ${itemsCount} items`
        : items[0].productName;
    const r2 = params.buyer_email;

    // Generate signature
    const signature = generateFonepaySignature({
      merchantCode: config.merchantCode,
      paymentMode,
      amount,
      currency,
      date,
      paymentReferenceNumber,
      r1,
      r2,
      returnUrl,
      secretKey: config.secretKey,
    });

    // Generate payment URL
    const paymentUrl = generateFonepayPaymentUrl({
      gatewayUrl: config.gatewayUrl,
      merchantCode: config.merchantCode,
      prn: paymentReferenceNumber,
      amount,
      r1,
      r2,
      returnUrl,
      signature,
    });

    // Create HTML page that redirects to FonePay
    const formHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Redirecting to FonePay...</title>
          <meta http-equiv="refresh" content="0;url=${paymentUrl}">
          <style>
            body {
              font-family: system-ui, -apple-system, sans-serif;
              display: flex;
              justify-content: center;
              align-items: center;
              min-height: 100vh;
              margin: 0;
              background: linear-gradient(135deg, #3B2F2F 0%, #D4A373 100%);
            }
            .loader {
              text-align: center;
              color: white;
              background: rgba(255, 255, 255, 0.1);
              padding: 3rem 4rem;
              border-radius: 1rem;
              backdrop-filter: blur(10px);
              box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
            }
            .spinner {
              border: 4px solid rgba(238, 49, 36, 0.3);
              border-radius: 50%;
              border-top: 4px solid #ee3124;
              width: 50px;
              height: 50px;
              animation: spin 1s linear infinite;
              margin: 0 auto 24px;
            }
            h2 {
              font-size: 1.5rem;
              margin-bottom: 0.5rem;
              font-weight: 600;
            }
            p {
              font-size: 1rem;
              opacity: 0.9;
              margin: 0;
            }
            @keyframes spin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          </style>
        </head>
        <body>
          <div class="loader">
            <div class="spinner"></div>
            <h2>Redirecting to FonePay Payment Gateway...</h2>
            <p>Please wait while we redirect you to complete your payment</p>
          </div>
          <script>
            window.location.href = "${paymentUrl}";
          </script>
        </body>
      </html>
    `;

    return {
      success: true,
      formHtml,
      transactionUuid: paymentReferenceNumber,
    };
  } catch (error) {
    console.error('Failed to initiate multi-product FonePay payment:', error);
    return {
      success: false,
      error:
        error instanceof Error ? error.message : 'Failed to initiate payment',
    };
  }
}

/**
 * Handle payment failure
 */
export async function handlePaymentFailure(
  transactionUuid?: string
): Promise<void> {
  try {
    console.log('Payment failed for transaction:', transactionUuid);

    // Here you can:
    // 1. Update order status to failed in your database
    // 2. Log the failed transaction
    // 3. Send notification
  } catch (error) {
    console.error('Error handling payment failure:', error);
  }
}

/**
 * Initiate FonePay payment - generates HTML form that auto-submits to FonePay
 */
export async function initiateFonepayPayment(
  params: FonepayPaymentParams & { offerCode?: string | null }
): Promise<InitiatePaymentResult> {
  try {
    const config = getFonepayConfig();
    const paymentReferenceNumber = generatePaymentReferenceNumber();

    // Get current host from headers to preserve subdomain
    const headersList = await headers();
    const host = headersList.get('host') || 'localhost:3000';
    const protocol = host.includes('localhost') ? 'http' : 'https';
    const baseUrl = `${protocol}://${host}`;

    // Price, stock and delivery fee come from the database and the chosen
    // option, never from the request (params.amount / shippingFee are ignored).
    const shippingFee = shippingFeeFor(params.shippingOption);
    if (shippingFee === null) {
      return { success: false, error: 'Please choose a delivery option.' };
    }
    const quote = await quoteCheckoutLines({
      lines: [{ productId: params.productId, quantity: params.quantity }],
    });
    if (!quote.ok) {
      return { success: false, error: quote.error };
    }
    const itemsSubtotal = quote.itemsSubtotal;

    // Get product details to find seller
    const product = await getProductById({ id: params.productId });
    if (!product) {
      return {
        success: false,
        error: 'Product not found',
      };
    }

    // One item discount (072 stacking rule), snapshotted below.
    const discountResult = await resolveCheckoutDiscount({
      sellerId: product.store_id,
      lines: [{ productId: params.productId, quantity: params.quantity }],
      itemsSubtotal,
      code: params.offerCode,
      buyerEmail: params.buyer_email,
      // Hold the Thriftverse offer for the payment window (074), keyed by
      // the transaction id the settle step will see.
      hold: { key: paymentReferenceNumber, ttlSeconds: HOLD_TTL_SECONDS.gateway },
    });

    if (!discountResult.ok) {
      return { success: false, error: discountResult.error };
    }

    const discountedItemsTotal = discountResult.result.discountedItemsTotal;

    // Free delivery, resolved server-side and snapshotted below — FonePay is
    // book-then-settle like eSewa, so the order must later settle at the price
    // the buyer was actually charged, not at whatever the campaign says by then.
    const freeDelivery = await resolveFreeDeliveryForCheckout({
      itemsSubtotal,
      shippingOption: params.shippingOption || null,
      shippingFee,
    });
    const payableShippingFee = freeDelivery?.payableShippingFee ?? shippingFee;
    const deliveryDiscount = freeDelivery?.deliveryDiscountAmount ?? 0;

    const totalAmount = discountedItemsTotal + payableShippingFee;

    // Store payment metadata for order creation after payment success
    const supabase = createServiceRoleClient();
    const { error: metadataError } = await supabase
      .from('payment_metadata')
      .insert({
        transaction_uuid: paymentReferenceNumber,
        product_id: params.productId,
        seller_id: product.store_id,
        buyer_email: params.buyer_email,
        buyer_name: params.buyer_name,
        shipping_address: params.shipping_address,
        amount: totalAmount,
        items_subtotal: itemsSubtotal,
        discounted_items_total: discountedItemsTotal,
        quantity: params.quantity,
        payment_method: 'FonePay',
        shipping_option: params.shippingOption || null,
        buyer_notes: params.buyer_notes || null,
        ...paymentMetadataDiscountFields(discountResult.result),
        free_delivery_campaign_id: freeDelivery?.campaignId ?? null,
        delivery_discount_amount: deliveryDiscount || null,
      });

    if (metadataError) {
      await releasePlatformOfferHold(paymentReferenceNumber);
      console.error('Error storing payment metadata:', metadataError);
      return {
        success: false,
        error: 'Failed to initialize payment',
      };
    }

    // FonePay parameters
    const amount = totalAmount.toFixed(2);
    const currency = 'NPR';
    const paymentMode = 'P'; // P = Payment
    const date = getFonepayDate(); // MM/DD/YYYY format
    const returnUrl = `${baseUrl}/payment/success`;
    const r1 = params.productName; // Product/Payment description
    const r2 = params.buyer_email; // Additional info

    // Generate HMAC-SHA512 signature
    const signature = generateFonepaySignature({
      merchantCode: config.merchantCode,
      paymentMode,
      amount,
      currency,
      date,
      paymentReferenceNumber,
      r1,
      r2,
      returnUrl,
      secretKey: config.secretKey,
    });

    // Generate payment URL with query parameters (FonePay uses GET, not POST)
    const paymentUrl = generateFonepayPaymentUrl({
      gatewayUrl: config.gatewayUrl,
      merchantCode: config.merchantCode,
      prn: paymentReferenceNumber,
      amount,
      r1,
      r2,
      returnUrl,
      signature,
    });

    // Create HTML page that redirects to FonePay (using GET request via URL)
    const formHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Redirecting to FonePay...</title>
          <meta http-equiv="refresh" content="0;url=${paymentUrl}">
          <style>
            body {
              font-family: system-ui, -apple-system, sans-serif;
              display: flex;
              justify-content: center;
              align-items: center;
              min-height: 100vh;
              margin: 0;
              background: linear-gradient(135deg, #3B2F2F 0%, #D4A373 100%);
            }
            .loader {
              text-align: center;
              color: white;
              background: rgba(255, 255, 255, 0.1);
              padding: 3rem 4rem;
              border-radius: 1rem;
              backdrop-filter: blur(10px);
              box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
            }
            .spinner {
              border: 4px solid rgba(238, 49, 36, 0.3);
              border-radius: 50%;
              border-top: 4px solid #ee3124;
              width: 50px;
              height: 50px;
              animation: spin 1s linear infinite;
              margin: 0 auto 24px;
            }
            h2 {
              font-size: 1.5rem;
              margin-bottom: 0.5rem;
              font-weight: 600;
            }
            p {
              font-size: 1rem;
              opacity: 0.9;
              margin: 0;
            }
            @keyframes spin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          </style>
        </head>
        <body>
          <div class="loader">
            <div class="spinner"></div>
            <h2>Redirecting to FonePay Payment Gateway...</h2>
            <p>Please wait while we redirect you to complete your payment</p>
          </div>
          <script>
            window.location.href = "${paymentUrl}";
          </script>
        </body>
      </html>
    `;

    return {
      success: true,
      formHtml,
      transactionUuid: paymentReferenceNumber,
    };
  } catch (error) {
    console.error('Failed to initiate FonePay payment:', error);
    return {
      success: false,
      error:
        error instanceof Error ? error.message : 'Failed to initiate payment',
    };
  }
}

/**
 * Verify FonePay payment response
 */
export async function verifyFonepayPayment(
  paymentReferenceNumber: string,
  amount: string,
  receivedSignature: string,
  uid: string = ''
): Promise<VerifyPaymentResult> {
  try {
    const config = getFonepayConfig();

    // Verify signature
    const isValid = verifyFonepayResponse(receivedSignature, {
      merchantCode: config.merchantCode,
      paymentReferenceNumber,
      amount,
      uid,
      secretKey: config.secretKey,
    });

    if (!isValid) {
      console.error('FonePay payment signature verification failed');
      return {
        success: false,
        error: 'Invalid payment signature',
      };
    }

    // Retrieve payment metadata for order creation later
    const supabase = createServiceRoleClient();
    const { data: metadata, error: metadataFetchError } = await supabase
      .from('payment_metadata')
      .select('*')
      .eq('transaction_uuid', paymentReferenceNumber)
      .single();

    if (metadataFetchError || !metadata) {
      console.error('Error fetching payment metadata:', metadataFetchError);
      return {
        success: false,
        error: 'Payment verified but metadata not found',
      };
    }

    // Store transaction code in metadata for order creation
    await supabase
      .from('payment_metadata')
      .update({ transaction_code: paymentReferenceNumber })
      .eq('transaction_uuid', paymentReferenceNumber);

    console.log('FonePay payment verified successfully!');

    return {
      success: true,
      data: {
        transactionCode: paymentReferenceNumber,
        amount: amount,
        status: 'COMPLETE',
        transactionUuid: paymentReferenceNumber,
        metadata: {
          seller_id: metadata.seller_id,
          product_id: metadata.product_id,
          quantity: metadata.quantity || 1,
          buyer_email: metadata.buyer_email,
          buyer_name: metadata.buyer_name,
          shipping_address: metadata.shipping_address,
          is_processed: metadata.is_processed,
        },
      },
    };
  } catch (error) {
    console.error('Failed to verify FonePay payment:', error);
    return {
      success: false,
      error:
        error instanceof Error ? error.message : 'Payment verification failed',
    };
  }
}
