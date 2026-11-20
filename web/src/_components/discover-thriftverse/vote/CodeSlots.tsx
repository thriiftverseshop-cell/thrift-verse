import { DIGIT_VOTE_PATTERN } from '@/lib/campaigns/digit-vote';

interface CodeSlotsProps {
  /** Digit to show in the voted slot; null keeps the `?`. */
  digit: number | null;
  /** Gold glow on the voted slot - for the leader and the reveal. */
  highlight?: boolean;
}

/** The winning code as six tiles, with the voted digit's tile marked. */
export default function CodeSlots({
  digit,
  highlight = false,
}: CodeSlotsProps) {
  return (
    <div
      className="flex justify-center gap-1.5 sm:gap-2.5"
      role="img"
      aria-label={`Winning code ${DIGIT_VOTE_PATTERN.replace('X', digit === null ? 'unknown digit' : String(digit))}`}
    >
      {DIGIT_VOTE_PATTERN.split('').map((char, i) => {
        const isSlot = char === 'X';
        return (
          <span
            key={i}
            className={`flex h-14 w-11 items-center justify-center rounded-xl font-sans text-2xl font-bold tabular-nums sm:h-20 sm:w-16 sm:text-4xl ${
              isSlot
                ? 'border-2 border-dashed border-[var(--dt-gold)] text-[var(--dt-gold)]'
                : 'dt-card text-white'
            }`}
            style={
              isSlot && highlight
                ? { boxShadow: 'var(--dt-gold-glow)', borderStyle: 'solid' }
                : undefined
            }
          >
            {isSlot ? (digit === null ? '?' : digit) : char}
          </span>
        );
      })}
    </div>
  );
}
