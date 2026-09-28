import { DT_CAMPAIGN } from '@/lib/campaigns/discover-thriftverse';
import { CalendarX, MessageCircle } from 'lucide-react';

/** Stands in for the entry form once the window has passed. */
export default function EntriesClosed() {
  return (
    <section className="relative z-10 px-5 pb-10">
      <div className="dt-card mx-auto w-full max-w-lg p-6 text-center sm:p-8">
        <CalendarX className="mx-auto h-8 w-8 text-[var(--dt-gold)]" />
        <h2 className="dt-gold-text font-heading mt-4 text-2xl font-bold">
          Entries are closed
        </h2>
        <p className="mt-3 text-sm text-white/55">
          {DT_CAMPAIGN.name} stopped taking entries on Oct 21. Winner announcements
          and the further process will be shared on our WhatsApp channel.
        </p>
        <a
          href={DT_CAMPAIGN.whatsappChannelUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="dt-btn-gold mt-6 flex w-full cursor-pointer items-center justify-center gap-2 px-6 py-3.5 text-base font-semibold"
        >
          <MessageCircle className="relative z-10 h-4 w-4" />
          <span className="relative z-10">Follow on WhatsApp</span>
          <span className="dt-sheen" />
        </a>
      </div>
    </section>
  );
}
