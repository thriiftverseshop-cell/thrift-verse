'use client';

import {
  createReliefDonation,
  getReliefShippingEstimate,
} from '@/actions/relief-donation';
import BranchPicker from '@/_components/donate/BranchPicker';
import {
  RELIEF_DELIVERY_TYPE,
  RELIEF_DESTINATION_LABEL,
  RELIEF_ITEMS,
  RELIEF_MAX_WEIGHT_KG,
  RELIEF_OTHER_ITEM_ID,
  RELIEF_OTHER_MAX_LENGTH,
} from '@/lib/constants/relief-campaign';
import type { NCMBranch } from '@/lib/ncm/client';
import {
  reliefDonationSchema,
  type ReliefDonationFormData,
} from '@/lib/validations/relief-donation';
import { yupResolver } from '@hookform/resolvers/yup';
import { AlertCircle, Check, Loader2, PackageCheck, Truck } from 'lucide-react';
import { useEffect, useState, useTransition } from 'react';
import { Controller, useForm } from 'react-hook-form';
import toast from 'react-hot-toast';

export interface DonationSuccessData {
  ncmOrderId: number;
  deliveryType: string;
  pickupBranch: string;
  destinationBranch: string;
}

interface DonationFormProps {
  branches: NCMBranch[];
  onSuccess: (data: DonationSuccessData) => void;
}

const fieldClass = (hasError: boolean) =>
  `w-full rounded-xl border bg-surface px-4 py-3 text-primary placeholder:text-primary/30 transition-colors focus:border-secondary focus:ring-2 focus:ring-secondary/20 focus:outline-none ${
    hasError ? 'border-red-500' : 'border-border'
  }`;

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1.5 flex items-center gap-1.5 text-sm text-red-500">
      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
      {message}
    </p>
  );
}

export default function DonationForm({
  branches,
  onSuccess,
}: DonationFormProps) {
  const [isPending, startTransition] = useTransition();
  const [estimate, setEstimate] = useState<number | null>(null);

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    formState: { errors },
  } = useForm<ReliefDonationFormData>({
    resolver: yupResolver(reliefDonationSchema),
    defaultValues: {
      donor_name: '',
      donor_phone: '',
      donor_phone2: null,
      donor_email: null,
      delivery_type: RELIEF_DELIVERY_TYPE,
      pickup_branch: '',
      item_categories: [],
      item_other: null,
      weight_kg: 2,
      donor_note: null,
    },
  });

  const pickupBranch = watch('pickup_branch');
  const selectedItems = watch('item_categories') ?? [];
  const hasOther = selectedItems.includes(RELIEF_OTHER_ITEM_ID);

  // Show donors the courier cost Thriftverse absorbs on their behalf. Purely
  // informational: a failed estimate must never block the donation.
  useEffect(() => {
    if (!pickupBranch) {
      setEstimate(null);
      return;
    }

    let cancelled = false;
    getReliefShippingEstimate(pickupBranch, RELIEF_DELIVERY_TYPE)
      .then((result) => {
        if (!cancelled)
          setEstimate(result.success ? (result.charge ?? null) : null);
      })
      .catch(() => {
        if (!cancelled) setEstimate(null);
      });

    return () => {
      cancelled = true;
    };
  }, [pickupBranch]);

  const toggleItem = (id: string) => {
    const next = selectedItems.includes(id)
      ? selectedItems.filter((item) => item !== id)
      : [...selectedItems, id];
    setValue('item_categories', next, { shouldValidate: true });

    // Dropping "Something else" must drop what was typed into it, or a stale
    // note rides along on a parcel that no longer claims to contain it.
    if (id === RELIEF_OTHER_ITEM_ID && !next.includes(RELIEF_OTHER_ITEM_ID)) {
      setValue('item_other', null, { shouldValidate: true });
    }
  };

  const onSubmit = (data: ReliefDonationFormData) => {
    startTransition(async () => {
      const result = await createReliefDonation(data);

      if (result.success && result.data) {
        onSuccess({
          ncmOrderId: result.data.ncmOrderId,
          deliveryType: result.data.deliveryType,
          pickupBranch: result.data.pickupBranch,
          destinationBranch: result.data.destinationBranch,
        });
      } else {
        toast.error(result.error || 'Something went wrong. Please try again.');
      }
    });
  };

  if (branches.length === 0) {
    return (
      <div className="border-border bg-surface rounded-2xl border p-8 text-center">
        <AlertCircle className="text-primary/30 mx-auto mb-3 h-8 w-8" />
        <h3 className="font-heading text-primary text-lg font-bold">
          The courier network is not responding right now
        </h3>
        <p className="text-primary/60 mt-2 text-sm">
          We could not load the NCM branch list, so we cannot book a pickup this
          minute. Please try again shortly. The drive is still open.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-10">
      {/* ── Who is sending ─────────────────────────── */}
      <fieldset className="space-y-5" disabled={isPending}>
        <legend className="font-heading text-primary mb-1 text-lg font-bold">
          1. Who is sending this
        </legend>
        <p className="text-primary/55 -mt-1 text-sm">
          NCM needs a name and number on the parcel. We use it only to reach you
          about this shipment.
        </p>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="text-primary mb-2 block text-sm font-medium">
              Full name <span className="text-red-500">*</span>
            </label>
            <input
              {...register('donor_name')}
              placeholder="Your full name"
              className={fieldClass(!!errors.donor_name)}
            />
            <FieldError message={errors.donor_name?.message} />
          </div>

          <div>
            <label className="text-primary mb-2 block text-sm font-medium">
              Mobile number <span className="text-red-500">*</span>
            </label>
            <input
              {...register('donor_phone')}
              type="tel"
              inputMode="numeric"
              placeholder="98XXXXXXXX"
              className={fieldClass(!!errors.donor_phone)}
            />
            <FieldError message={errors.donor_phone?.message} />
          </div>

          <div>
            <label className="text-primary mb-2 block text-sm font-medium">
              Alternate number{' '}
              <span className="text-primary/40 font-normal">(optional)</span>
            </label>
            <input
              {...register('donor_phone2')}
              type="tel"
              inputMode="numeric"
              placeholder="97XXXXXXXX"
              className={fieldClass(!!errors.donor_phone2)}
            />
            <FieldError message={errors.donor_phone2?.message} />
          </div>

          <div>
            <label className="text-primary mb-2 block text-sm font-medium">
              Email{' '}
              <span className="text-primary/40 font-normal">(optional)</span>
            </label>
            <input
              {...register('donor_email')}
              type="email"
              placeholder="you@example.com"
              className={fieldClass(!!errors.donor_email)}
            />
            <FieldError message={errors.donor_email?.message} />
          </div>
        </div>
      </fieldset>

      {/* ── How it reaches us ──────────────────────── */}
      <fieldset className="space-y-5" disabled={isPending}>
        <legend className="font-heading text-primary mb-1 text-lg font-bold">
          2. Where you will drop it off
        </legend>
        <p className="text-primary/55 -mt-1 text-sm">
          Hand your sealed parcel over at your nearest NCM counter. It is
          addressed to{' '}
          <span className="text-primary font-semibold">
            {RELIEF_DESTINATION_LABEL}
          </span>
          , where we collect it. Thriftverse pays the courier, so you pay
          nothing at the counter.
        </p>

        <Controller
          control={control}
          name="pickup_branch"
          render={({ field }) => (
            <BranchPicker
              branches={branches}
              value={field.value}
              onChange={field.onChange}
              error={errors.pickup_branch?.message}
            />
          )}
        />

        {estimate !== null && (
          <div className="border-accent-1/25 bg-accent-1/5 flex items-start gap-3 rounded-xl border p-4">
            <Truck className="text-accent-1 mt-0.5 h-4 w-4 shrink-0" />
            <p className="text-primary/70 text-sm">
              NCM will charge{' '}
              <span className="text-primary font-semibold">Rs. {estimate}</span>{' '}
              to move this parcel to Kathmandu.{' '}
              <span className="text-accent-1 font-semibold">
                Thriftverse covers it.
              </span>{' '}
              Nothing is collected from you at the counter.
            </p>
          </div>
        )}
      </fieldset>

      {/* ── What is inside ─────────────────────────── */}
      <fieldset className="space-y-5" disabled={isPending}>
        <legend className="font-heading text-primary mb-1 text-lg font-bold">
          3. What is inside
        </legend>
        <p className="text-primary/55 -mt-1 text-sm">
          Pick everything that applies. This is how our Kathmandu team sorts
          parcels before they go up the hill.
        </p>

        <div className="flex flex-wrap gap-2">
          {RELIEF_ITEMS.map((item) => {
            const isActive = selectedItems.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleItem(item.id)}
                aria-pressed={isActive}
                className={`cursor-pointer rounded-full border px-4 py-2 text-sm transition-all ${
                  isActive
                    ? 'border-secondary bg-secondary text-primary font-semibold'
                    : 'border-border bg-surface text-primary/70 hover:border-secondary/60'
                }`}
              >
                {isActive && <Check className="mr-1.5 inline h-3.5 w-3.5" />}
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => toggleItem(RELIEF_OTHER_ITEM_ID)}
            aria-pressed={hasOther}
            className={`cursor-pointer rounded-full border px-4 py-2 text-sm transition-all ${
              hasOther
                ? 'border-secondary bg-secondary text-primary font-semibold'
                : 'border-border bg-surface text-primary/70 hover:border-secondary/60 border-dashed'
            }`}
          >
            {hasOther && <Check className="mr-1.5 inline h-3.5 w-3.5" />}
            Something else
          </button>
        </div>
        <FieldError message={errors.item_categories?.message} />

        {hasOther && (
          <div>
            <label className="text-primary mb-2 block text-sm font-medium">
              What else is in the parcel?{' '}
              <span className="text-red-500">*</span>
            </label>
            <input
              {...register('item_other')}
              maxLength={RELIEF_OTHER_MAX_LENGTH}
              placeholder="Baby formula, school bags, a wheelchair…"
              className={fieldClass(!!errors.item_other)}
            />
            <FieldError message={errors.item_other?.message} />
          </div>
        )}

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="text-primary mb-2 block text-sm font-medium">
              Approximate weight (kg) <span className="text-red-500">*</span>
            </label>
            <input
              {...register('weight_kg', { valueAsNumber: true })}
              type="number"
              step="0.5"
              min="0.5"
              max={RELIEF_MAX_WEIGHT_KG}
              className={fieldClass(!!errors.weight_kg)}
            />
            <FieldError message={errors.weight_kg?.message} />
            <p className="text-primary/45 mt-1.5 text-xs">
              A rough guess is fine. NCM weighs it at the counter.
            </p>
          </div>

          <div>
            <label className="text-primary mb-2 block text-sm font-medium">
              Note for our team{' '}
              <span className="text-primary/40 font-normal">(optional)</span>
            </label>
            <textarea
              {...register('donor_note')}
              rows={3}
              placeholder="Sizes, quantities, anything we should know…"
              className={`${fieldClass(!!errors.donor_note)} resize-none`}
            />
            <FieldError message={errors.donor_note?.message} />
          </div>
        </div>
      </fieldset>

      <div className="border-border border-t pt-6">
        <button
          type="submit"
          disabled={isPending}
          className="bg-primary text-surface hover:bg-primary/90 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-6 py-4 text-base font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              Booking your pickup…
            </>
          ) : (
            <>
              <PackageCheck className="h-5 w-5" />
              Book my pickup
            </>
          )}
        </button>
        <p className="text-primary/45 mt-3 text-center text-xs">
          This books a real NCM shipment addressed to Thriftverse. Please only
          book it once your parcel is actually packed and ready.
        </p>
      </div>
    </form>
  );
}
