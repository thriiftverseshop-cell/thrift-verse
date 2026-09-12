'use client';

import type { DonationSuccessData } from '@/_components/donate/DonationForm';
import {
  RELIEF_DESTINATION_ADDRESS,
  RELIEF_DESTINATION_LABEL,
} from '@/lib/constants/relief-campaign';
import { CheckCircle2, Copy, MapPin, PackageCheck, Share2 } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';

export default function DonationSuccess({
  data,
}: {
  data: DonationSuccessData;
}) {
  const [copied, setCopied] = useState(false);

  const copyOrderId = async () => {
    try {
      await navigator.clipboard.writeText(String(data.ncmOrderId));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy. Please note the number down manually.');
    }
  };

  const share = async () => {
    const text =
      'I just sent a parcel to the Rasuwa flood survivors through Thriftverse. Blankets, raincoats and warm clothes, dropped at my nearest NCM branch, free.';
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'Thriftverse: Rasuwa relief drive',
          text,
          url: window.location.href,
        });
      } else {
        await navigator.clipboard.writeText(`${text} ${window.location.href}`);
        toast.success('Link copied. Thank you for spreading the word.');
      }
    } catch {
      // The user dismissed the share sheet. Nothing to report.
    }
  };

  return (
    <div className="border-accent-1/30 bg-surface rounded-2xl border p-6 sm:p-10">
      <div className="bg-accent-1/10 mx-auto flex h-14 w-14 items-center justify-center rounded-full">
        <CheckCircle2 className="text-accent-1 h-7 w-7" />
      </div>

      <h2 className="font-heading text-primary mt-5 text-center text-2xl font-bold sm:text-3xl">
        Your parcel is booked.
      </h2>
      <p className="text-primary/60 mx-auto mt-2 max-w-md text-center">
        Somewhere in Rasuwa, a family is sleeping under a tarpaulin tonight.
        What you just packed is on its way to them.
      </p>

      <div className="border-border bg-background mt-8 rounded-xl border p-5">
        <p className="text-primary/45 text-xs font-semibold tracking-wider uppercase">
          NCM order ID
        </p>
        <div className="mt-1.5 flex items-center justify-between gap-4">
          <span className="font-heading text-primary text-2xl font-bold tracking-wide">
            #{data.ncmOrderId}
          </span>
          <button
            type="button"
            onClick={copyOrderId}
            className="border-border bg-surface text-primary/70 hover:border-secondary hover:text-primary flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-2 text-sm transition-colors"
          >
            {copied ? (
              <CheckCircle2 className="text-accent-1 h-4 w-4" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>

      <div className="mt-6 space-y-4">
        <h3 className="font-heading text-primary text-base font-bold">
          What happens next
        </h3>

        <ol className="space-y-4">
          <li className="flex gap-3">
            <span className="bg-secondary text-primary mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold">
              1
            </span>
            <p className="text-primary/70 text-sm leading-relaxed">
              Take your sealed parcel to{' '}
              <span className="text-primary font-semibold">
                NCM {data.pickupBranch}
              </span>{' '}
              and quote NCM order ID{' '}
              <span className="text-primary font-semibold">
                #{data.ncmOrderId}
              </span>
              . Write the code on the parcel too; it saves the counter staff a
              phone call.
            </p>
          </li>

          <li className="flex gap-3">
            <span className="bg-secondary text-primary mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold">
              2
            </span>
            <p className="text-primary/70 text-sm leading-relaxed">
              Nothing is collected from you. The delivery charge is billed to
              Thriftverse. If anyone at the counter asks you for money, call us
              before paying.
            </p>
          </li>

          <li className="flex gap-3">
            <span className="bg-secondary text-primary mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold">
              3
            </span>
            <p className="text-primary/70 text-sm leading-relaxed">
              Our team receives it at{' '}
              <span className="text-primary font-semibold">
                {RELIEF_DESTINATION_LABEL}
              </span>
              , sorts it by category and size, and loads it onto the next convoy
              heading up to the affected wards.
            </p>
          </li>
        </ol>
      </div>

      <div className="border-border bg-background mt-6 flex items-start gap-3 rounded-xl border p-4">
        <MapPin className="text-secondary mt-0.5 h-4 w-4 shrink-0" />
        <p className="text-primary/65 text-sm">
          <span className="text-primary font-semibold">Destination:</span>{' '}
          {RELIEF_DESTINATION_ADDRESS}. Every parcel in this drive goes to the
          same place, which is how we keep the sorting honest and the convoy
          full.
        </p>
      </div>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={share}
          className="bg-primary text-surface hover:bg-primary/90 flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-6 py-3 text-base font-semibold transition-colors"
        >
          <Share2 className="h-4 w-4" />
          Ask someone else to send one
        </button>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="border-primary text-primary hover:bg-primary hover:text-surface flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border px-6 py-3 text-base font-semibold transition-colors"
        >
          <PackageCheck className="h-4 w-4" />
          Send another parcel
        </button>
      </div>
    </div>
  );
}
