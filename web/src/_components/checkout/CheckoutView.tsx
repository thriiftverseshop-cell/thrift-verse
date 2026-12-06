'use client';

import { getCartDetails, type CartDetails } from '@/actions/cart';
import {
  previewCheckoutDiscount,
  type CheckoutDiscountPreview,
} from '@/actions/platform-offers';
import FadeImage from '@/_components/common/FadeImage';
import { FormCombobox } from '@/_components/forms';
import type { PaymentMethod } from '@/_components/PaymentMethodSelector';
import PolicyAcceptance from '@/_components/PolicyAcceptance';
import { getShippingFee } from '@/_components/ShippingOptionSelector';
import { useFreeDeliveryCampaign } from '@/hooks/useFreeDeliveryCampaign';
import { ClarityEvents, trackClarity } from '@/lib/analytics/clarity';
import { AnalyticsEvents, trackEvent } from '@/lib/analytics/events';
import { pinTint } from '@/lib/card-layout';
import { districtsOfNepal } from '@/lib/constants/districts';
import {
  amountToUnlockFreeDelivery,
  freeDeliveryApplies,
  quoteDelivery,
} from '@/lib/free-delivery';
import { CheckoutFormData, checkoutSchema } from '@/lib/validations/checkout';
import type { ShippingAddress } from '@/types/database';
import { formatAmount } from '@/utils/formatPrice';
import { yupResolver } from '@hookform/resolvers/yup';
import { ChevronLeft, Lock } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import FlowHeader from './FlowHeader';

export interface CheckoutLine {
  id: string;
  name: string;
  price: number;
  quantity: number;
  image?: string | null;
}

export interface PlaceOrderInput {
  method: PaymentMethod;
  data: CheckoutFormData;
  shippingAddress: ShippingAddress;
  shippingOption: 'home' | 'branch';
  /**
   * The LIST fee: the waiver is resolved and booked server-side, so sending the
   * discounted fee would both hide the subsidy from the order record and let a
   * tampered client claim free delivery.
   */
  listShippingFee: number;
  offerCode?: string;
}

export interface PlaceOrderResult {
  success: boolean;
  orderId?: string;
  /** The order page's key (lib/order-access), returned with a COD order. */
  accessKey?: string;
  formHtml?: string;
  error?: string;
}

// Kept for the tab only. A shopper back from a failed or cancelled eSewa payment
// finds their details filled in, and "Try again" returns to this checkout.
const DETAILS_KEY = 'thriftverse:checkout-details';
export const LAST_CHECKOUT_KEY = 'thriftverse:last-checkout';

function remember(key: string, value: string) {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    /* a convenience only */
  }
}

interface CheckoutViewProps {
  lines: CheckoutLine[];
  linesLoading?: boolean;
  itemsTotal: number;
  currency: string;
  /** Who an offer code is checked against; null until it has loaded. */
  sellerId: string | null;
  storeName?: string | null;
  back: { href: string; label: string };
  placeOrder: (input: PlaceOrderInput) => Promise<PlaceOrderResult>;
  /** Runs just before leaving for the confirmation page or the payment gateway. */
  onOrderPlaced?: (method: PaymentMethod) => void;
}

const LABEL = 'flex flex-col gap-1.5 text-[13px] font-semibold';
const INPUT =
  'border-line text-primary placeholder:text-muted focus:border-primary h-[52px] w-full rounded-2xl border bg-surface px-4 text-base font-normal outline-none transition-colors aria-invalid:border-deal-was';
const FIELDSET =
  'border-border m-0 flex flex-col gap-3.5 rounded-3xl border p-[18px] lg:rounded-[28px] lg:p-6';

function Legend({ number, children }: { number: number; children: React.ReactNode }) {
  return (
    <legend className="float-left mb-1 flex w-full items-center gap-2.5 p-0 text-[17px] font-extrabold lg:text-[19px]">
      <span className="bg-primary text-surface inline-flex h-[30px] w-[30px] items-center justify-center rounded-full text-sm">
        {number}
      </span>
      {children}
    </legend>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <span className="text-deal-was text-[13px] font-medium">{message}</span>;
}

function RadioDot({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className="border-primary flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2"
    >
      {on && <span className="bg-primary h-2.5 w-2.5 rounded-full" />}
    </span>
  );
}

function radioClass(on: boolean) {
  return `text-primary cursor-pointer rounded-[20px] p-4 text-left ${
    on ? 'border-primary bg-panel border-2' : 'border-line bg-surface border'
  }`;
}

const isOfferFailure = (message?: string | null) =>
  Boolean(message && /(offer code|invalid offer|expired)/i.test(message));

/**
 * The one-page guest checkout, for a single "Buy now" item or a store's cart.
 * Everything here is display and collection: the server actions passed in as
 * `placeOrder` re-resolve prices, offers and free delivery before charging.
 */
export default function CheckoutView({
  lines,
  linesLoading = false,
  itemsTotal,
  currency,
  sellerId,
  storeName,
  back,
  placeOrder,
  onOrderPlaced,
}: CheckoutViewProps) {
  const router = useRouter();
  const [method, setMethod] = useState<PaymentMethod>('esewa');
  const [shipping, setShipping] = useState<'home' | 'branch'>('home');
  const [processing, setProcessing] = useState(false);
  const [offerCode, setOfferCode] = useState('');
  // The item discount as the server will work it out (072): the best automatic
  // Thriftverse offer, or a typed code when it saves more. Never both.
  const [discountPreview, setDiscountPreview] = useState<CheckoutDiscountPreview | null>(null);
  const [offerLoading, setOfferLoading] = useState(false);
  const [offerError, setOfferError] = useState<string | null>(null);
  const [offerNotice, setOfferNotice] = useState<string | null>(null);
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [policyError, setPolicyError] = useState<string | null>(null);
  const [details, setDetails] = useState<CartDetails | null>(null);
  const { campaign } = useFreeDeliveryCampaign();

  const {
    register,
    formState: { errors },
    getFieldState,
    getValues,
    reset,
    setFocus,
    setValue,
    trigger,
    watch,
  } = useForm<CheckoutFormData>({
    resolver: yupResolver(checkoutSchema),
    defaultValues: {
      buyer_name: '',
      buyer_email: '',
      phone: '',
      street: '',
      city: '',
      district: '',
      country: 'Nepal',
      buyer_notes: '',
    },
  });

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(DETAILS_KEY);
      if (saved) reset({ ...getValues(), ...JSON.parse(saved), country: 'Nepal' });
    } catch {
      /* nothing saved, or unreadable: start empty */
    }
  }, [reset, getValues]);

  const lineIds = lines.map((line) => line.id).join(',');
  useEffect(() => {
    if (!lineIds) return;
    getCartDetails(lineIds.split(','))
      .then(setDetails)
      .catch(() => {
        /* only extra detail; the order doesn't depend on it */
      });
  }, [lineIds]);

  // The automatic offer (and any applied code) for these lines. Display only:
  // the order actions re-resolve it before charging.
  const lineKey = lines.map((line) => `${line.id}:${line.quantity}`).join(',');
  const appliedCodeRef = useRef<string | null>(null);
  const refreshDiscount = useCallback(
    async (code: string | null) => {
      if (!lineKey) return;
      const refs = lineKey.split(',').map((part) => {
        const [productId, quantity] = part.split(':');
        return { productId, quantity: Number(quantity) };
      });
      const run = (withCode: string | null) =>
        previewCheckoutDiscount({ lines: refs, sellerId, code: withCode });
      let result = await run(code);
      if (!result.ok && code) {
        // The code stopped working (e.g. the cart changed): fall back to the offer.
        appliedCodeRef.current = null;
        result = await run(null);
      }
      setDiscountPreview(result.ok ? result.preview : null);
    },
    [lineKey, sellerId]
  );
  useEffect(() => {
    refreshDiscount(appliedCodeRef.current).catch(() => {
      /* no preview: the list price shows, and the server still applies offers */
    });
  }, [refreshDiscount]);

  const listShippingFee = getShippingFee(shipping);
  // Free delivery is per ORDER and shown as a preview: every server action
  // re-resolves it before charging, so this can only be optimistic on display.
  const delivery = quoteDelivery(campaign, shipping, itemsTotal, listShippingFee);
  const unlockAmount = amountToUnlockFreeDelivery(campaign, itemsTotal);
  const shippingFee = delivery.payableShippingFee;
  const applied = discountPreview?.applied ?? null;
  const appliedCode = applied && applied.kind !== 'auto' ? applied : null;
  const itemDiscount = Math.min(applied?.discount ?? 0, itemsTotal);
  const unitDiscounts = applied?.unitDiscounts ?? {};
  const discountedItems = Math.round((itemsTotal - itemDiscount) * 100) / 100;
  const total = discountedItems + shippingFee;

  const money = (amount: number) => formatAmount(amount, currency);

  // A line under a Thriftverse offer shows the offer, not the seller's deal.
  const markedDown = lines.reduce((sum, line) => {
    if (unitDiscounts[line.id]) return sum;
    const original = details?.products[line.id]?.originalPrice;
    return original ? sum + (original - line.price) * line.quantity : sum;
  }, 0);
  const saved = markedDown + itemDiscount;
  const itemCount = lines.reduce((sum, line) => sum + line.quantity, 0);

  const lineMeta = (line: CheckoutLine) => {
    const product = details?.products[line.id];
    return [
      product?.brand,
      product?.size,
      line.quantity > 1 ? `Qty ${line.quantity}` : null,
      storeName,
    ]
      .filter(Boolean)
      .join(' · ');
  };

  const applyOffer = async () => {
    const code = offerCode.trim().toUpperCase();
    if (!sellerId) {
      setOfferError('Store details are still loading. Please try again.');
      return;
    }
    if (!code) {
      setOfferError('Enter an offer code first.');
      return;
    }
    setOfferError(null);
    setOfferNotice(null);
    setOfferLoading(true);
    try {
      // Seller code → Thriftverse code → promo code, then compared with the
      // automatic offer: only the bigger one applies.
      const result = await previewCheckoutDiscount({
        lines: lines.map((line) => ({ productId: line.id, quantity: line.quantity })),
        sellerId,
        code,
        buyerEmail: getValues('buyer_email') || null,
      });
      if (!result.ok) {
        trackClarity(ClarityEvents.OFFER_CODE_FAILED);
        setOfferError(result.error || 'Invalid offer code');
        return;
      }
      setDiscountPreview(result.preview);
      if (result.preview.codeLostToAuto) {
        appliedCodeRef.current = null;
        setOfferCode('');
        setOfferNotice('Your code saves less than the current offer, so we kept the offer.');
        return;
      }
      const won = result.preview.applied;
      if (!won || won.kind === 'auto' || !won.code) {
        setOfferError('Invalid offer code');
        return;
      }
      appliedCodeRef.current = won.code;
      setOfferCode(won.code);
      trackClarity(ClarityEvents.OFFER_CODE_APPLIED);
      toast.success(`Offer applied: −${money(won.discount)}`);
    } catch (error) {
      console.error('Failed to apply offer code:', error);
      trackClarity(ClarityEvents.OFFER_CODE_FAILED);
      setOfferError('Could not apply offer code right now.');
    } finally {
      setOfferLoading(false);
    }
  };

  const clearOffer = () => {
    appliedCodeRef.current = null;
    setOfferCode('');
    setOfferError(null);
    setOfferNotice(null);
    refreshDiscount(null).catch(() => {
      /* keeps the last preview */
    });
  };

  const fail = (message?: string, prefix = '') => {
    setProcessing(false);
    if (isOfferFailure(message)) {
      trackClarity(ClarityEvents.OFFER_CODE_FAILED);
      setOfferError(message || 'Invalid offer code');
      appliedCodeRef.current = null;
      refreshDiscount(null).catch(() => {
        /* keeps the last preview */
      });
    }
    trackClarity(ClarityEvents.ERROR_SHOWN);
    toast.error(message ? `${prefix}${message}` : `${prefix}Something went wrong`);
  };

  const submit = async () => {
    if (processing) return;

    const valid = await trigger();
    if (!valid) {
      trackClarity(ClarityEvents.ERROR_SHOWN);
      toast.error('Please fill in all required fields');
      const firstInvalid = (
        ['buyer_name', 'phone', 'buyer_email', 'district', 'city', 'street'] as const
      ).find((field) => getFieldState(field).invalid);
      if (firstInvalid === 'district') {
        document.getElementById('checkout-district')?.scrollIntoView({ block: 'center' });
      } else if (firstInvalid) {
        setFocus(firstInvalid);
      }
      return;
    }

    if (!policyAccepted) {
      setPolicyError(
        'Please accept the Terms of Service and Return & Refund Policy to continue.'
      );
      trackClarity(ClarityEvents.ERROR_SHOWN);
      toast.error('Please accept the terms and return & refund policy');
      return;
    }

    const data = getValues();
    remember(
      DETAILS_KEY,
      JSON.stringify({
        buyer_name: data.buyer_name,
        buyer_email: data.buyer_email,
        phone: data.phone,
        street: data.street,
        city: data.city,
        district: data.district,
        buyer_notes: data.buyer_notes,
      })
    );
    remember(LAST_CHECKOUT_KEY, window.location.pathname + window.location.search);
    trackEvent(AnalyticsEvents.PLACE_ORDER, {
      payment_method: method,
      total_amount: total,
      currency,
    });
    setProcessing(true);

    try {
      const result = await placeOrder({
        method,
        data,
        shippingAddress: {
          street: data.street,
          city: data.city,
          district: data.district,
          country: data.country,
          phone: data.phone,
        },
        shippingOption: shipping,
        listShippingFee,
        offerCode: appliedCode?.code ?? undefined,
      });

      if (method === 'cod') {
        if (result.success && result.orderId) {
          // Online orders count on the order page, once the payment is confirmed.
          trackClarity(ClarityEvents.ORDER_PLACED, { payment_method: 'cod' });
          onOrderPlaced?.(method);
          toast.success('Order placed successfully!');
          router.push(
            `/order/${result.orderId}?view=buyer&placed=1&k=${result.accessKey ?? ''}`
          );
        } else {
          fail(result.error || 'Failed to place order');
        }
      } else if (result.success && result.formHtml) {
        trackClarity(ClarityEvents.PAYMENT_STARTED, { payment_method: method });
        onOrderPlaced?.(method);
        const paymentWindow = window.open('', '_self');
        if (paymentWindow) {
          paymentWindow.document.write(result.formHtml);
          paymentWindow.document.close();
        }
      } else {
        fail(result.error || 'Unknown error', 'Payment initiation failed: ');
      }
    } catch (error) {
      console.error('Error processing order:', error);
      trackClarity(ClarityEvents.ERROR_SHOWN);
      toast.error('Failed to process order. Please try again.');
      setProcessing(false);
    }
  };

  const ctaLabel = processing
    ? method === 'cod'
      ? 'Placing your order…'
      : 'Taking you to eSewa…'
    : method === 'cod'
      ? 'Place order · pay on delivery'
      : `Pay ${money(total)} with eSewa`;
  const ctaNote =
    method === 'cod'
      ? `Keep ${money(total)} ready for the rider.`
      : 'You’ll finish paying on eSewa.';

  const orderLines = (
    <div className="flex flex-col gap-3.5">
      {linesLoading
        ? [0].map((i) => (
            <div key={i} aria-hidden className="flex items-center gap-3">
              <span className="bg-fill h-[70px] w-14 animate-pulse rounded-xl" />
              <span className="flex flex-1 flex-col gap-1.5">
                <span className="bg-fill h-3.5 w-3/4 animate-pulse rounded-full" />
                <span className="bg-fill h-3 w-1/2 animate-pulse rounded-full" />
              </span>
            </div>
          ))
        : lines.map((line) => {
            const meta = lineMeta(line);
            return (
              <div key={line.id} className="flex items-center gap-3">
                <span className={`${pinTint(line.id)} relative block h-[70px] w-14 shrink-0 overflow-hidden rounded-xl`}>
                  {line.image && (
                    <FadeImage src={line.image} alt="" className="object-cover" sizes="56px" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <b className="line-clamp-2 text-sm">{line.name}</b>
                  {meta && <div className="text-muted truncate text-xs">{meta}</div>}
                </div>
                {unitDiscounts[line.id] ? (
                  <span className="shrink-0 text-right text-sm">
                    <b className="text-deal">
                      {money((line.price - unitDiscounts[line.id]) * line.quantity)}
                    </b>
                    <br />
                    <s className="text-deal-was text-xs">{money(line.price * line.quantity)}</s>
                  </span>
                ) : (
                  <b className="shrink-0 text-sm">{money(line.price * line.quantity)}</b>
                )}
              </div>
            );
          })}
    </div>
  );

  const offerField = (
    <div className="flex flex-col gap-2">
      {appliedCode ? (
        <div className="bg-tint-sage flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm">
          <span>
            <b>{appliedCode.code}</b> · −{money(appliedCode.discount)}
          </span>
          <button type="button" onClick={clearOffer} className="cursor-pointer font-semibold underline">
            Remove
          </button>
        </div>
      ) : (
        <div className="flex gap-2">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Offer code</span>
            <input
              type="text"
              value={offerCode}
              onChange={(e) => {
                setOfferCode(e.target.value.toUpperCase());
                if (offerError) setOfferError(null);
                if (offerNotice) setOfferNotice(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void applyOffer();
                }
              }}
              placeholder="Offer code"
              aria-invalid={Boolean(offerError)}
              className={`${INPUT} h-12`}
            />
          </label>
          <button
            type="button"
            onClick={applyOffer}
            disabled={offerLoading}
            className="bg-fill hover:bg-primary/10 h-12 shrink-0 cursor-pointer rounded-full px-5 text-sm font-semibold transition-colors disabled:opacity-60"
          >
            {offerLoading ? 'Applying…' : 'Apply'}
          </button>
        </div>
      )}
      <FieldError message={offerError ?? undefined} />
      {offerNotice && <span className="text-muted text-[13px] font-medium">{offerNotice}</span>}
    </div>
  );

  const totals = (
    <dl className="flex flex-col gap-2.5 text-[15px]">
      <div className="flex justify-between gap-3">
        <dt className="text-muted">Items</dt>
        <dd className="font-semibold">{money(itemsTotal)}</dd>
      </div>
      {applied && itemDiscount > 0 && (
        <div className="flex justify-between gap-3">
          <dt className="text-muted">
            {applied.kind === 'auto' ? 'Thriftverse offer' : `Offer ${applied.label}`}
          </dt>
          <dd className="text-deal font-semibold">−{money(itemDiscount)}</dd>
        </div>
      )}
      <div className="flex justify-between gap-3">
        <dt className="text-muted">{shipping === 'home' ? 'Home delivery' : 'Branch pickup'}</dt>
        <dd className="font-semibold">
          {delivery.isFree ? (
            <span className="text-deal">Free</span>
          ) : (
            money(shippingFee)
          )}
        </dd>
      </div>
      {saved > 0 && (
        <div className="flex justify-between gap-3">
          <dt className="text-muted">You save</dt>
          <dd className="text-deal font-bold">{money(saved)}</dd>
        </div>
      )}
      <div className="border-line flex justify-between gap-3 border-t pt-3 text-lg">
        <dt className="font-extrabold">Total</dt>
        <dd className="font-extrabold">{money(total)}</dd>
      </div>
    </dl>
  );

  const policy = (
    <PolicyAcceptance
      checked={policyAccepted}
      onChange={(checked) => {
        setPolicyAccepted(checked);
        if (checked) setPolicyError(null);
      }}
      error={policyError}
    />
  );

  return (
    <div className="bg-background text-primary min-h-screen pb-36 lg:pb-0">
      <div className="hidden lg:block">
        <FlowHeader action={back}>
          <span className="text-muted flex items-center gap-2 text-sm font-semibold">
            <Lock className="h-4 w-4" strokeWidth={2} aria-hidden />
            Secure guest checkout
          </span>
        </FlowHeader>
      </div>

      <header className="border-border flex items-center gap-2 border-b px-3 py-2.5 lg:hidden">
        <Link
          href={back.href}
          aria-label={back.label}
          className="flex h-11 w-11 items-center justify-center rounded-full"
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={2.2} aria-hidden />
        </Link>
        <b className="flex-1 text-[17px]">Checkout</b>
        <span className="text-muted pr-1 text-xs font-semibold">Guest · secure</span>
      </header>

      <details className="bg-panel m-3 rounded-[20px] px-4 py-3.5 lg:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-bold [&::-webkit-details-marker]:hidden">
          <span>
            {itemCount} {itemCount === 1 ? 'item' : 'items'} · show
          </span>
          <span>{money(total)}</span>
        </summary>
        <div className="pt-3.5">{orderLines}</div>
      </details>

      <div className="mx-auto max-w-[1120px] px-3 lg:px-6 lg:pt-8 lg:pb-[72px]">
        <h1 className="mb-1.5 hidden text-4xl font-extrabold tracking-[-0.03em] lg:block">
          Checkout
        </h1>
        <p className="text-muted mb-7 hidden text-[15px] lg:block">
          One page, no account. We’ll email your order code.
        </p>

        <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
          <form
            // Enter in a field must not place an order: the buttons do that.
            onSubmit={(e) => e.preventDefault()}
            className="flex min-w-0 flex-1 flex-col gap-3 lg:gap-4"
          >
            <fieldset className={FIELDSET}>
              <Legend number={1}>Your details</Legend>
              <div className="clear-both grid gap-3 sm:grid-cols-2">
                <label className={LABEL}>
                  Full name
                  <input
                    {...register('buyer_name')}
                    type="text"
                    autoComplete="name"
                    placeholder="Sita Sharma"
                    aria-invalid={Boolean(errors.buyer_name)}
                    className={INPUT}
                  />
                  <FieldError message={errors.buyer_name?.message} />
                </label>
                <label className={LABEL}>
                  Mobile number
                  <span
                    className={`border-line focus-within:border-primary flex h-[52px] overflow-hidden rounded-2xl border ${
                      errors.phone ? 'border-deal-was' : ''
                    }`}
                  >
                    <span className="bg-fill text-muted flex items-center px-3.5 text-base font-semibold">
                      +977
                    </span>
                    <input
                      {...register('phone')}
                      type="tel"
                      autoComplete="tel-national"
                      inputMode="tel"
                      placeholder="98XXXXXXXX"
                      aria-invalid={Boolean(errors.phone)}
                      className="min-w-0 flex-1 px-4 text-base font-normal outline-none"
                    />
                  </span>
                  <FieldError message={errors.phone?.message} />
                </label>
              </div>
              <label className={LABEL}>
                Email
                <input
                  {...register('buyer_email')}
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  aria-invalid={Boolean(errors.buyer_email)}
                  className={INPUT}
                />
                {errors.buyer_email ? (
                  <FieldError message={errors.buyer_email.message} />
                ) : (
                  <span className="text-muted font-medium">Your order code goes here.</span>
                )}
              </label>
            </fieldset>

            <fieldset className={FIELDSET}>
              <Legend number={2}>Delivery</Legend>
              <div className="clear-both grid gap-3 sm:grid-cols-2">
                <div id="checkout-district">
                  <FormCombobox
                    label="District"
                    placeholder="Search district…"
                    error={errors.district?.message}
                    options={[...districtsOfNepal]}
                    value={watch('district')}
                    onChange={(value) => setValue('district', value, { shouldValidate: true })}
                    labelClassName="mb-1.5 block text-[13px] font-semibold"
                    boxClassName="h-[52px] rounded-2xl"
                  />
                </div>
                <label className={LABEL}>
                  City / municipality
                  <input
                    {...register('city')}
                    type="text"
                    autoComplete="address-level2"
                    placeholder="Kathmandu"
                    aria-invalid={Boolean(errors.city)}
                    className={INPUT}
                  />
                  <FieldError message={errors.city?.message} />
                </label>
              </div>
              <label className={LABEL}>
                Tole, street and house / landmark
                <input
                  {...register('street')}
                  type="text"
                  autoComplete="street-address"
                  placeholder="e.g. Baluwatar, near Bhatbhateni, 2nd lane"
                  aria-invalid={Boolean(errors.street)}
                  className={INPUT}
                />
                <FieldError message={errors.street?.message} />
              </label>

              <div role="radiogroup" aria-label="Delivery method" className="mt-1 grid gap-3 sm:grid-cols-2">
                {(
                  [
                    { id: 'home', name: 'Home delivery', desc: 'NCM brings it to your door' },
                    { id: 'branch', name: 'Pick up at NCM branch', desc: 'Collect it from your nearest branch' },
                  ] as const
                ).map((option) => {
                  const on = shipping === option.id;
                  const fee = getShippingFee(option.id);
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setShipping(option.id)}
                      className={`${radioClass(on)} flex flex-col gap-1`}
                    >
                      <span className="flex w-full items-center justify-between gap-2">
                        <b className="text-base">{option.name}</b>
                        <RadioDot on={on} />
                      </span>
                      <span className="text-muted text-[13px]">{option.desc}</span>
                      <span className="mt-1 text-sm font-bold">
                        {freeDeliveryApplies(campaign, option.id, itemsTotal) ? (
                          <>
                            <s className="text-muted mr-1.5 font-medium">{money(fee)}</s>
                            <span className="text-deal">Free</span>
                          </>
                        ) : (
                          money(fee)
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
              {unlockAmount > 0 && (
                <p className="text-muted text-sm">
                  Add <b className="text-primary">{money(unlockAmount)}</b> more to get free delivery.
                </p>
              )}

              <details className="border-border border-t pt-3">
                <summary className="cursor-pointer text-sm font-semibold">
                  Add a note for the seller (optional)
                </summary>
                <label className="mt-2.5 block">
                  <span className="sr-only">Note for the seller</span>
                  <textarea
                    {...register('buyer_notes')}
                    rows={3}
                    placeholder="e.g. Please call before delivery"
                    className="border-line focus:border-primary w-full resize-y rounded-2xl border px-4 py-3 text-[15px] outline-none"
                  />
                  <FieldError message={errors.buyer_notes?.message} />
                </label>
              </details>
            </fieldset>

            <fieldset className={FIELDSET}>
              <Legend number={3}>Payment</Legend>
              <div role="radiogroup" aria-label="Payment method" className="clear-both flex flex-col gap-2.5">
                {(
                  [
                    { id: 'esewa', name: 'eSewa', desc: 'Pay now, then you come straight back here' },
                    { id: 'cod', name: 'Cash on delivery', desc: 'Pay the NCM rider when your parcel arrives' },
                  ] as const
                ).map((option) => {
                  const on = method === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => {
                        trackEvent(AnalyticsEvents.PAYMENT_METHOD_SELECT, { method: option.id });
                        setMethod(option.id);
                      }}
                      className={`${radioClass(on)} flex items-center gap-3.5`}
                    >
                      <RadioDot on={on} />
                      <span className="flex-1">
                        <b className="text-base">{option.name}</b>
                        <br />
                        <span className="text-muted text-[13px]">{option.desc}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* The phone has no side panel, so its contents follow the form. */}
            <div className="flex flex-col gap-3 lg:hidden">
              <div className="bg-tint-sage rounded-[20px] px-4 py-3.5 text-[13px] leading-normal">
                <b>Thriftverse Guarantee:</b> full refund if a piece isn’t as described.
              </div>
              {offerField}
              <div className="px-1 pt-1">{totals}</div>
              {policy}
            </div>
          </form>

          <aside
            aria-label="Order summary"
            className="bg-panel sticky top-6 hidden w-[400px] shrink-0 flex-col gap-4 rounded-[28px] p-6 lg:flex"
          >
            <h2 className="text-xl font-extrabold">Your order</h2>
            {orderLines}
            {offerField}
            <div className="border-line border-t pt-4">{totals}</div>
            {policy}
            <button
              type="button"
              onClick={submit}
              disabled={processing}
              className="bg-primary text-surface h-14 cursor-pointer rounded-full text-base font-bold disabled:cursor-wait disabled:opacity-70"
            >
              {ctaLabel}
            </button>
            <span className="text-muted text-center text-xs leading-[1.6]">{ctaNote}</span>
            <div className="bg-tint-sage rounded-[20px] px-4 py-3.5 text-[13px] leading-normal">
              <b>Thriftverse Guarantee:</b> full refund if a piece isn’t as described. See the{' '}
              <Link href="/return-refund-policy" target="_blank" className="underline">
                Return policy
              </Link>
              .
            </div>
          </aside>
        </div>
      </div>

      <div className="bg-surface border-border fixed inset-x-0 bottom-0 z-40 flex flex-col gap-1.5 border-t px-3.5 pt-3 pb-[max(20px,env(safe-area-inset-bottom))] lg:hidden">
        <button
          type="button"
          onClick={submit}
          disabled={processing}
          className="bg-primary text-surface h-[54px] cursor-pointer rounded-full text-base font-bold disabled:cursor-wait disabled:opacity-70"
        >
          {ctaLabel}
        </button>
        <span className="text-muted text-center text-[11px]">{ctaNote}</span>
      </div>
    </div>
  );
}
