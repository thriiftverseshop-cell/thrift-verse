import { DT_CAMPAIGN } from '@/lib/campaigns/discover-thriftverse';
import { CalendarCheck, MessageCircle } from 'lucide-react';

/**
 * Shown once voting closes. The final number is announced on the WhatsApp
 * channel, so this page deliberately shows no digit and no counts.
 */
export default function VotingClosed() {
  return (
    <section className="dt-rise mx-auto w-full max-w-lg pt-10 text-center">
      <span
        className="mx-auto flex h-16 w-16 items-center justify-center rounded-full"
        style={{
          background: 'rgba(212,163,115,0.14)',
          border: '1px solid var(--dt-line-strong)',
          boxShadow: 'var(--dt-gold-glow-soft)',
        }}
        aria-hidden="true"
      >
        <CalendarCheck className="h-7 w-7 text-[var(--dt-gold)]" />
      </span>

      <p className="dt-eyebrow mt-6">Lucky Lakh · Final draw</p>
      <h1 className="dt-gold-text font-heading mt-3 pb-2 text-4xl leading-[1.2] font-bold sm:text-5xl">
        Voting has closed
      </h1>
      <p className="mx-auto mt-4 max-w-md text-sm text-white/60 sm:text-base">
        Thank you to everyone who voted. The final number will be announced on
        our WhatsApp channel - follow it so you don&rsquo;t miss the result.
      </p>

      <a
        href={DT_CAMPAIGN.whatsappChannelUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="dt-btn-gold mt-8 flex w-full cursor-pointer items-center justify-center gap-2 px-6 py-3.5 text-base font-semibold"
      >
        <MessageCircle className="relative z-10 h-4 w-4" />
        <span className="relative z-10">Follow on WhatsApp</span>
        <span className="dt-sheen" />
      </a>
    </section>
  );
}
