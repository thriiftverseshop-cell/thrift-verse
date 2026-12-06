'use client';

import TrackOnView from '@/_components/analytics/TrackOnView';
import {
  CampaignDetails,
  DtAura,
  DtHero,
  DtNavbar,
  EntriesClosed,
  EntryForm,
  SuccessStep,
} from '@/_components/discover-thriftverse';
import { ClarityEvents } from '@/lib/analytics/clarity';
import { areEntriesClosed, type DtEntrySummary } from '@/lib/campaigns/discover-thriftverse';
import { useEffect, useState, useSyncExternalStore } from 'react';

const noopSubscribe = () => () => {};
const areEntriesClosedNow = () => areEntriesClosed();
const entriesOpenOnServer = () => false;

export default function DiscoverThriftversePage() {
  const [entry, setEntry] = useState<DtEntrySummary | null>(null);
  // Read on the client only: the page is prerendered, so a build-time check
  // would go stale. The server snapshot says "open" so hydration matches, then
  // the client re-reads the clock. The server action enforces the cutoff anyway.
  const closed = useSyncExternalStore(noopSubscribe, areEntriesClosedNow, entriesOpenOnServer);

  // Submitting swaps the whole page for the confirmation, so the old scroll
  // offset would otherwise drop people into the middle of it.
  useEffect(() => {
    if (!entry) return;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [entry]);

  return (
    // `dt-theme` scopes every campaign token; `dt-grain` needs the relative
    // parent for its ::after overlay.
    <div className="dt-theme dt-grain relative min-h-screen overflow-x-hidden">
      <TrackOnView event={ClarityEvents.CAMPAIGN_VIEWED} />
      <DtAura />

      {entry ? (
        <SuccessStep entry={entry} />
      ) : (
        // The form is the landing view: visitors arrive from a bio link ready
        // to enter, and the campaign story sits below it for anyone who wants
        // to read first. Nothing is gated behind a step.
        <>
          <DtNavbar />
          <DtHero />
          {closed ? <EntriesClosed /> : <EntryForm onSuccess={setEntry} />}
          <CampaignDetails />
        </>
      )}
    </div>
  );
}
