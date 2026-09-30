'use client';

import { DT_CAMPAIGN } from '@/lib/campaigns/discover-thriftverse';
import { MessageCircle, X } from 'lucide-react';
import { useEffect, useRef } from 'react';

interface WhatsappChannelModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Native <dialog> via showModal(): the browser supplies the focus trap, Escape
 * to close and the top-layer stacking, so none of it is hand-rolled here. It
 * stays a DOM child of `.dt-theme`, so the campaign tokens still apply.
 */
export default function WhatsappChannelModal({ open, onClose }: WhatsappChannelModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      // A click on the backdrop lands on the dialog itself, not its content.
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      aria-labelledby="dt-whatsapp-title"
      className="dt-dialog m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl p-0 text-center"
    >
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
          className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full"
          style={{
            background: 'rgba(212,163,115,0.14)',
            border: '1px solid var(--dt-line-strong)',
            boxShadow: 'var(--dt-gold-glow-soft)',
          }}
          aria-hidden="true"
        >
          <MessageCircle className="h-6 w-6 text-[var(--dt-gold)]" />
        </span>

        <h3
          id="dt-whatsapp-title"
          className="dt-gold-text font-heading text-2xl leading-tight font-bold"
        >
          Join our WhatsApp channel
        </h3>
        <p className="mt-3 text-sm text-white/55">
          Winner announcements and the further process will be shared on the
          Thriftverse channel. Follow it so you don&rsquo;t miss out.
        </p>

        <a
          href={DT_CAMPAIGN.whatsappChannelUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onClose}
          className="dt-btn-gold mt-6 flex w-full cursor-pointer items-center justify-center gap-2 px-6 py-3.5 text-base font-semibold"
        >
          <MessageCircle className="relative z-10 h-4 w-4" />
          <span className="relative z-10">Follow on WhatsApp</span>
          <span className="dt-sheen" />
        </a>
        <button
          type="button"
          onClick={onClose}
          className="mt-3 cursor-pointer text-xs text-white/40 transition-colors hover:text-white/70"
        >
          Maybe later
        </button>
      </div>
    </dialog>
  );
}
