'use client';

import { DIGITS, DIGIT_VOTE_PATTERN } from '@/lib/campaigns/digit-vote';
import { CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import VoteConfirmModal from './VoteConfirmModal';

interface DigitVoteFormProps {
  /** False before the window opens: the picker shows but can't be submitted. */
  open: boolean;
  onVoted: () => void;
}

/**
 * Step 1 of voting: pick a digit. The participation code is asked for in
 * VoteConfirmModal, which verifies it and records the vote.
 */
export default function DigitVoteForm({ open, onVoted }: DigitVoteFormProps) {
  const [digit, setDigit] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [votedDigit, setVotedDigit] = useState<number | null>(null);

  if (votedDigit !== null) {
    return (
      <section className="dt-card dt-rise mx-auto w-full max-w-lg p-6 text-center sm:p-8">
        <CheckCircle2 className="mx-auto h-9 w-9 text-[var(--dt-gold)]" />
        <h2 className="dt-gold-text font-heading mt-4 text-2xl font-bold">
          Vote recorded
        </h2>
        <p className="mt-3 text-sm text-white/60">
          Your code was verified and you voted{' '}
          <span className="font-semibold text-white">{votedDigit}</span> —
          making the code{' '}
          <span className="font-sans font-semibold tracking-wider text-white tabular-nums">
            {DIGIT_VOTE_PATTERN.replace('X', String(votedDigit))}
          </span>
          . Watch the live votes below; the winner is revealed when voting
          closes.
        </p>
      </section>
    );
  }

  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (open && digit !== null) setConfirming(true);
        }}
        className="dt-card mx-auto w-full max-w-lg space-y-6 p-5 sm:p-7"
        noValidate
      >
        <fieldset>
          <legend className="mb-3 text-sm font-medium text-white/65">
            Pick the missing digit{' '}
            <span className="text-[var(--dt-gold)]">*</span>
          </legend>
          <div className="grid grid-cols-5 gap-2 sm:gap-3">
            {DIGITS.map((d) => (
              <label
                key={d}
                className="dt-card-select relative flex aspect-square items-center justify-center font-sans text-2xl font-bold text-white tabular-nums sm:text-3xl"
              >
                <input
                  type="radio"
                  name="digit"
                  value={d}
                  checked={digit === d}
                  onChange={() => setDigit(d)}
                />
                {d}
              </label>
            ))}
          </div>
        </fieldset>

        <button
          type="submit"
          disabled={!open || digit === null}
          className="dt-btn-gold flex w-full cursor-pointer items-center justify-center gap-2 px-6 py-3.5 text-base font-semibold"
        >
          <span className="relative z-10">
            {!open
              ? 'Voting opens at 12:00 PM'
              : digit === null
                ? 'Pick a digit to vote'
                : `Vote for ${digit}`}
          </span>
          <span className="dt-sheen" />
        </button>
      </form>

      <VoteConfirmModal
        digit={confirming ? digit : null}
        onClose={() => setConfirming(false)}
        onVoted={(voted) => {
          setConfirming(false);
          setVotedDigit(voted);
          onVoted();
        }}
      />
    </>
  );
}
