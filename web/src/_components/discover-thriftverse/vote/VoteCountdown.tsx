import {
  DIGIT_VOTE_WINDOW_LABEL,
  formatCountdown,
  type DigitVotePhase,
} from '@/lib/campaigns/digit-vote';
import { Clock } from 'lucide-react';

interface VoteCountdownProps {
  phase: DigitVotePhase;
  msLeft: number | null;
}

const LABEL: Record<DigitVotePhase, string> = {
  upcoming: 'Voting opens in',
  open: 'Voting closes in',
  closed: 'Voting has closed',
};

export default function VoteCountdown({ phase, msLeft }: VoteCountdownProps) {
  return (
    <div className="dt-card mx-auto flex w-full max-w-lg flex-col items-center gap-1 px-5 py-4 text-center">
      <span className="dt-eyebrow flex items-center gap-1.5">
        {phase === 'open' && (
          <span className="relative flex h-2 w-2" aria-hidden="true">
            <span className="dt-pulse-ring absolute inline-flex h-full w-full rounded-full bg-[var(--dt-gold)]" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--dt-gold)]" />
          </span>
        )}
        {phase !== 'open' && <Clock className="h-3.5 w-3.5" />}
        {LABEL[phase]}
      </span>
      {msLeft !== null && (
        <span
          className="font-sans text-4xl font-extrabold text-white tabular-nums sm:text-5xl"
          aria-live="off"
        >
          {formatCountdown(msLeft)}
        </span>
      )}
      <span className="text-xs text-white/40">{DIGIT_VOTE_WINDOW_LABEL}</span>
    </div>
  );
}
