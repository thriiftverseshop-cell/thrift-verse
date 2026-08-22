'use client';

import {
  CampaignDetails,
  DtAura,
  DtHero,
  DtNavbar,
  EntryForm,
  SuccessStep,
} from '@/_components/discover-thriftverse';
import { useEffect, useState } from 'react';

export default function DiscoverThriftversePage() {
  const [code, setCode] = useState<string | null>(null);

  // Submitting swaps the whole page for the confirmation, so the old scroll
  // offset would otherwise drop people into the middle of it.
  useEffect(() => {
    if (!code) return;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [code]);

  return (
    // `dt-theme` scopes every campaign token; `dt-grain` needs the relative
    // parent for its ::after overlay.
    <div className="dt-theme dt-grain relative min-h-screen overflow-x-hidden">
      <DtAura />

      {code ? (
        <SuccessStep code={code} />
      ) : (
        // The form is the landing view: visitors arrive from a bio link ready
        // to enter, and the campaign story sits below it for anyone who wants
        // to read first. Nothing is gated behind a step.
        <>
          <DtNavbar />
          <DtHero />
          <EntryForm onSuccess={setCode} />
          <CampaignDetails />
        </>
      )}
    </div>
  );
}
