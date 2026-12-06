'use client';

import TrackOnView from '@/_components/analytics/TrackOnView';
import { DtAura, DtNavbar } from '@/_components/discover-thriftverse';
import {
  CodeSlots,
  DigitVoteForm,
  LiveTally,
  VoteCountdown,
  VotingClosed,
} from '@/_components/discover-thriftverse/vote';
import { DIGIT_VOTE_TIMER_ENABLED } from '@/lib/campaigns/digit-vote';
import { useDigitVote } from '@/hooks/useDigitVote';
import { ClarityEvents } from '@/lib/analytics/clarity';
import { Loader2 } from 'lucide-react';

/**
 * Lucky Lakh final-digit vote. Five digits of the winning code are drawn;
 * entrants vote the missing one during the window. The code's missing digit
 * stays "?" while voting runs; once voting closes the page says so and points
 * to WhatsApp, where the final number is announced.
 */
export default function DigitVotePage() {
  const { phase, msLeft, tally, totalVotes, refreshTally } = useDigitVote();

  return (
    <div className="dt-theme dt-grain relative min-h-screen overflow-x-hidden">
      <TrackOnView event={ClarityEvents.CAMPAIGN_VIEWED} />
      <DtAura />
      <DtNavbar />

      <main className="relative z-10 space-y-5 px-5 pt-6 pb-16">
        {phase === null ? (
          <div className="flex justify-center py-20 text-white/50">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : phase === 'closed' ? (
          // Voting over: the result is announced on WhatsApp, not here.
          <VotingClosed />
        ) : (
          <>
            <header className="mx-auto max-w-lg text-center">
              <p className="dt-eyebrow">Lucky Lakh · Final draw</p>
              <h1 className="dt-gold-text font-heading mt-3 pb-1 text-3xl leading-[1.2] font-bold sm:text-4xl">
                Vote the final digit
              </h1>
              <p className="mt-3 text-sm text-white/55">
                Five digits of the winning code are already drawn. Entrants pick
                the missing one - the most-voted digit completes the code.
              </p>
            </header>

            {/* The missing digit stays "?" until voting closes. */}
            <div className="py-2">
              <CodeSlots digit={null} />
            </div>

            {DIGIT_VOTE_TIMER_ENABLED && (
              <VoteCountdown phase={phase} msLeft={msLeft} />
            )}
            <DigitVoteForm open={phase === 'open'} onVoted={refreshTally} />
            {phase === 'open' && (
              <LiveTally tally={tally} totalVotes={totalVotes} />
            )}
          </>
        )}
      </main>
    </div>
  );
}
