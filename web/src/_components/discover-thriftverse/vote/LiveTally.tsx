import {
  pickWinningDigit,
  type DigitTallyRow,
} from '@/lib/campaigns/digit-vote';

interface LiveTallyProps {
  tally: DigitTallyRow[];
  totalVotes: number;
  /** "Live" while voting runs, "Final" after. */
  final?: boolean;
}

/** One bar per digit; the current leader is lit gold. */
export default function LiveTally({
  tally,
  totalVotes,
  final = false,
}: LiveTallyProps) {
  const leader = pickWinningDigit(tally);
  const max = Math.max(1, ...tally.map((row) => row.votes));

  return (
    <section
      className="dt-card mx-auto w-full max-w-lg p-5 sm:p-6"
      aria-labelledby="tally-heading"
    >
      <div className="mb-4 flex items-baseline justify-between">
        <h2
          id="tally-heading"
          className="font-heading text-lg font-bold text-white"
        >
          {final ? 'Final votes' : 'Live votes'}
        </h2>
        <span className="text-xs text-white/45">
          {totalVotes} vote{totalVotes === 1 ? '' : 's'}
        </span>
      </div>

      <ul className="space-y-2">
        {tally.map((row) => {
          const isLeader = row.digit === leader;
          return (
            <li key={row.digit} className="flex items-center gap-3">
              <span
                className={`w-5 text-center font-sans text-base font-bold tabular-nums ${
                  isLeader ? 'text-[var(--dt-gold)]' : 'text-white/70'
                }`}
              >
                {row.digit}
              </span>
              <div className="h-3 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                <div
                  className="h-full rounded-full transition-[width] duration-700 ease-out"
                  style={{
                    width: `${(row.votes / max) * 100}%`,
                    background: isLeader
                      ? 'var(--dt-gold-gradient)'
                      : 'rgba(232,213,183,0.28)',
                  }}
                />
              </div>
              <span
                className={`w-20 text-right text-xs tabular-nums ${
                  isLeader
                    ? 'font-semibold text-[var(--dt-gold)]'
                    : 'text-white/55'
                }`}
              >
                {row.votes} vote{row.votes === 1 ? '' : 's'}
              </span>
            </li>
          );
        })}
      </ul>

      {leader === null && (
        <p className="mt-4 text-center text-xs text-white/40">
          No votes yet - be the first.
        </p>
      )}
      {!final && leader !== null && (
        <p className="mt-4 text-center text-xs text-white/40">
          Ties go to the digit that reached the count first. Updates every few
          seconds.
        </p>
      )}
    </section>
  );
}
