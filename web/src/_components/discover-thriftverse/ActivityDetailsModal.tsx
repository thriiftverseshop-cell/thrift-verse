'use client';

import { DT_CAMPAIGN, type DtActivity } from '@/lib/campaigns/discover-thriftverse';
import { Coins, Smartphone, Video, X } from 'lucide-react';
import { useEffect, useRef } from 'react';

interface ActivityDetailsModalProps {
  activity: DtActivity | null;
  open: boolean;
  onClose: () => void;
  /** Validates the field; the modal only closes when this resolves true. */
  onSave: () => Promise<boolean>;
  /** The activity's input, registered by the parent form. */
  children: React.ReactNode;
}

const COPY: Record<DtActivity, { icon: typeof Coins; title: string; body: string }> = {
  thriftcoins: {
    icon: Coins,
    title: 'Load ThriftCoin',
    body: 'Top up any amount through eSewa in the Thriftverse app, then paste the eSewa transaction code here. You can find it in your eSewa app statement or the payment SMS.',
  },
  reel: {
    icon: Video,
    title: 'Share your reel',
    body: 'Post a short video about anything Thriftverse, tag us, and paste the link to the post here. Make sure the post is public.',
  },
};

/**
 * Collects the one detail each activity needs. Native <dialog>, like the
 * WhatsApp modal, so focus trapping and Escape come from the browser.
 *
 * It renders inside the entry <form> so its input stays part of that form for
 * react-hook-form. Every button here is therefore type="button", and Enter in
 * the input is intercepted - otherwise either would submit the whole entry.
 */
export default function ActivityDetailsModal({
  activity,
  open,
  onClose,
  onSave,
  children,
}: ActivityDetailsModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const handleSave = async () => {
    if (await onSave()) onClose();
  };

  const copy = activity ? COPY[activity] : null;
  const Icon = copy?.icon ?? Coins;

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target instanceof HTMLInputElement) {
          e.preventDefault();
          void handleSave();
        }
      }}
      aria-labelledby="dt-activity-title"
      className="dt-dialog m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl p-0"
    >
      {copy && (
        <div className="relative p-6 sm:p-8">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-4 right-4 cursor-pointer rounded-full p-1.5 text-white/40 transition-colors hover:text-white/80"
          >
            <X className="h-4 w-4" />
          </button>

          <span
            className="mb-4 flex h-11 w-11 items-center justify-center rounded-full"
            style={{
              background: 'rgba(212,163,115,0.14)',
              border: '1px solid var(--dt-line-strong)',
            }}
            aria-hidden="true"
          >
            <Icon className="h-5 w-5 text-[var(--dt-gold)]" />
          </span>

          <h3
            id="dt-activity-title"
            className="dt-gold-text font-heading text-2xl leading-tight font-bold"
          >
            {copy.title}
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-white/55">{copy.body}</p>

          {activity === 'thriftcoins' && (
            <div
              className="mt-5 rounded-xl p-4"
              style={{ background: 'rgba(212,163,115,0.06)', border: '1px solid var(--dt-line)' }}
            >
              <a
                href={DT_CAMPAIGN.coinLoadDeepLink}
                className="dt-btn-gold flex w-full cursor-pointer items-center justify-center gap-2 px-5 py-3 text-sm font-semibold"
              >
                <Smartphone className="relative z-10 h-4 w-4" />
                <span className="relative z-10">Open ThriftCoin loading in the app</span>
                <span className="dt-sheen" />
              </a>
              <p className="mt-2.5 text-center text-xs text-white/35">
                Works on the phone with Thriftverse installed. Don&rsquo;t have it?{' '}
                <a
                  href={DT_CAMPAIGN.playStoreUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[var(--dt-gold)]/80 hover:underline"
                >
                  Android
                </a>{' '}
                &middot;{' '}
                <a
                  href={DT_CAMPAIGN.appStoreUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[var(--dt-gold)]/80 hover:underline"
                >
                  iPhone
                </a>
              </p>
            </div>
          )}

          <div className="mt-5 text-left">{children}</div>

          <button
            type="button"
            onClick={handleSave}
            className="dt-btn-gold mt-6 flex w-full cursor-pointer items-center justify-center px-6 py-3.5 text-base font-semibold"
          >
            <span className="relative z-10">Save</span>
            <span className="dt-sheen" />
          </button>
        </div>
      )}
    </dialog>
  );
}
