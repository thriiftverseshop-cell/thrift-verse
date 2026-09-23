'use client';

import type { DtActivity } from '@/lib/campaigns/discover-thriftverse';
import { ChevronDown, Coins, Info, Trophy, Video } from 'lucide-react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { DT_DETAILS_ID, scrollToSection } from './scroll';

interface ActivityChoiceProps {
  /** Spread of register('activity') - keeps this a controlled RHF field. */
  registration: UseFormRegisterReturn;
  selected: DtActivity | null;
  error?: string;
}

const OPTIONS: {
  value: DtActivity;
  icon: typeof Coins;
  eyebrow: string;
  title: string;
  body: string;
}[] = [
  {
    value: 'thriftcoins',
    icon: Coins,
    eyebrow: 'Option A',
    title: 'Try ThriftCoin loading',
    body: 'Try out the ThriftCoin loading feature and top up through eSewa. Load whatever amount you want. Spending it is up to you.',
  },
  {
    value: 'reel',
    icon: Video,
    eyebrow: 'Option B',
    title: 'Make a reel',
    body: 'Post a short video about anything Thriftverse and tag us.',
  },
];

/**
 * Lives inside the form rather than on its own screen, so the form is
 * self-contained and can be the first thing a visitor sees.
 */
export default function ActivityChoice({ registration, selected, error }: ActivityChoiceProps) {
  return (
    <fieldset>
      <legend className="mb-2.5 text-sm font-medium text-white/65">
        Pick one activity to complete <span className="text-[var(--dt-gold)]">*</span>
      </legend>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {OPTIONS.map((option) => {
          const Icon = option.icon;
          return (
            <label
              key={option.value}
              className="dt-card-select relative flex gap-3 p-4"
              data-selected={selected === option.value}
            >
              <input type="radio" value={option.value} {...registration} />
              <span className="dt-radio-dot mt-0.5" aria-hidden="true" />
              <span className="min-w-0">
                <span className="flex items-center gap-1.5">
                  <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--dt-gold)]" />
                  <span className="dt-eyebrow">{option.eyebrow}</span>
                </span>
                <span className="mt-1 block text-sm font-semibold text-white">
                  {option.title}
                </span>
                <span className="mt-1 block text-xs leading-relaxed text-white/45">
                  {option.body}
                </span>
              </span>
            </label>
          );
        })}
      </div>

      {error && <p className="mt-1.5 text-xs text-red-400">{error}</p>}

      {/* Outside the cards on purpose: a <details> inside a <label> would
          toggle the radio it lives in every time someone opened it. */}
      <details className="dt-disclosure mt-3">
        <summary>
          <Info className="h-3.5 w-3.5" aria-hidden="true" />
          What is ThriftCoin?
          <ChevronDown className="dt-disclosure__chevron h-3.5 w-3.5" aria-hidden="true" />
        </summary>
        <div className="dt-disclosure__body">
          <p>
            ThriftCoin is Thriftverse&rsquo;s in-app credit. You top it up
            through eSewa and use it to buy products from Thriftverse, the same
            way you would pay with cash at checkout.
          </p>
          <p className="mt-2">
            For this campaign you only need to try the loading feature. There is
            no minimum and nothing to spend: your coins sit in your wallet until
            you want them. They have no cash value on their own and cannot be
            withdrawn back to eSewa, so load an amount you are happy to keep.
          </p>
        </div>
      </details>

      {/* The honest trade-off, stated where the choice is actually made. */}
      <div
        className="mt-3 flex items-start gap-2.5 rounded-xl p-3"
        style={{
          background: 'rgba(212,163,115,0.06)',
          border: '1px solid var(--dt-line)',
        }}
      >
        <Trophy className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--dt-gold)]" />
        <p className="text-xs leading-relaxed text-white/55">
          Both options get you a code. Reels compete for the headline prize;
          ThriftCoin entries go into a separate draw.{' '}
          <button
            type="button"
            onClick={() => scrollToSection(DT_DETAILS_ID)}
            className="cursor-pointer font-medium text-[var(--dt-gold)] underline-offset-2 hover:underline"
          >
            Read the full rules
          </button>
        </p>
      </div>
    </fieldset>
  );
}
