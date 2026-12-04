'use client';

import { castDigitVote } from '@/actions/lucky-lakh-vote';
import { ClarityEvents, trackClarity } from '@/lib/analytics/clarity';
import {
  DIGIT_VOTE_PATTERN,
  normalizeParticipationCode,
  PARTICIPATION_CODE_PATTERN,
} from '@/lib/campaigns/digit-vote';
import { KeyRound, Loader2, ShieldCheck, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import DtField from '../DtField';

interface VoteConfirmModalProps {
  /** The digit being voted for; null keeps the dialog closed. */
  digit: number | null;
  onClose: () => void;
  /** Called only after the server verified the code and recorded the vote. */
  onVoted: (digit: number) => void;
}

/**
 * Second step of voting: the participation code. Native <dialog> like
 * WhatsappChannelModal (focus trap, Escape, top layer). The vote is cast only
 * from here, after the server verifies the code - an invalid code keeps the
 * dialog open with the reason, so the voter can correct it.
 */
export default function VoteConfirmModal({
  digit,
  onClose,
  onVoted,
}: VoteConfirmModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const open = digit !== null;
  const normalizedCode = normalizeParticipationCode(code);
  const codeComplete = PARTICIPATION_CODE_PATTERN.test(normalizedCode);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Never close mid-request: the result has nowhere else to show.
  const close = () => {
    if (submitting) return;
    setError(null);
    onClose();
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (digit === null || !codeComplete || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const result = await castDigitVote({
        participationCode: normalizedCode,
        digit,
      });
      if (result.success) {
        trackClarity(ClarityEvents.VOTE_CAST);
        setCode('');
        onVoted(digit);
      } else {
        trackClarity(ClarityEvents.ERROR_SHOWN);
        setError(result.error ?? 'Could not record your vote.');
      }
    } catch {
      trackClarity(ClarityEvents.ERROR_SHOWN);
      setError('Could not reach the server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={close}
      onCancel={(e) => {
        if (submitting) e.preventDefault();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      aria-labelledby="dt-vote-confirm-title"
      className="dt-dialog m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl p-0 text-left"
    >
      <form onSubmit={handleConfirm} className="relative p-6 sm:p-8" noValidate>
        <button
          type="button"
          onClick={close}
          disabled={submitting}
          aria-label="Close"
          className="absolute top-4 right-4 cursor-pointer rounded-full p-1.5 text-white/40 transition-colors hover:text-white/80 disabled:cursor-not-allowed"
        >
          <X className="h-4 w-4" />
        </button>

        <p className="dt-eyebrow text-center">Confirm your vote</p>
        <h3
          id="dt-vote-confirm-title"
          className="dt-gold-text font-heading mt-2 pb-1 text-center text-2xl leading-[1.2] font-bold"
        >
          Voting for {digit}
        </h3>
        {digit !== null && (
          <p className="mt-2 text-center text-sm text-white/55">
            Makes the code{' '}
            <span className="font-sans font-semibold tracking-wider text-white tabular-nums">
              {DIGIT_VOTE_PATTERN.replace('X', String(digit))}
            </span>
          </p>
        )}

        <div className="mt-6">
          <DtField
            label="Participation code"
            name="participation_code"
            required
            icon={<KeyRound className="h-3.5 w-3.5" />}
            inputMode="numeric"
            autoComplete="off"
            maxLength={6}
            placeholder="6-digit code from your Lucky Lakh entry"
            value={code}
            disabled={submitting}
            onChange={(e) => {
              setCode(e.target.value.replace(/[^0-9]/g, ''));
              if (error) setError(null);
            }}
            error={error ?? undefined}
          />
        </div>

        <p
          className="mt-4 flex gap-2 rounded-lg px-3 py-2.5 text-xs text-white/60"
          style={{
            background: 'rgba(212,163,115,0.08)',
            border: '1px solid var(--dt-line)',
          }}
        >
          <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--dt-gold)]" />
          <span>
            Your participation code must be verified before your vote counts.
            Only valid Lucky Lakh entries can vote, one vote per code, and a
            vote can&apos;t be changed.
          </span>
        </p>

        <button
          type="submit"
          disabled={!codeComplete || submitting}
          className="dt-btn-gold mt-6 flex w-full cursor-pointer items-center justify-center gap-2 px-6 py-3.5 text-base font-semibold"
        >
          {submitting && (
            <Loader2 className="relative z-10 h-4 w-4 animate-spin" />
          )}
          <span className="relative z-10">
            {submitting ? 'Verifying code…' : 'Confirm vote'}
          </span>
          <span className="dt-sheen" />
        </button>
        <button
          type="button"
          onClick={close}
          disabled={submitting}
          className="mx-auto mt-3 block cursor-pointer text-xs text-white/40 transition-colors hover:text-white/70 disabled:cursor-not-allowed"
        >
          Pick a different digit
        </button>
      </form>
    </dialog>
  );
}
